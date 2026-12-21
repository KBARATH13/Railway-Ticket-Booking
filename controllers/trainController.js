const Train = require('../models/Train');
const Booking = require('../models/Booking');
const { isIsoDate, todayInIndia } = require('../travel-date');

function getRoute(train) {
    return train.route && train.route.length > 0
        ? train.route
        : [
            { station: train.from, departure: train.departure, arrival: null, dayOffset: 0, distanceKm: 0 },
            { station: train.to, departure: null, arrival: train.arrival, dayOffset: null, distanceKm: null }
        ];
}

function segmentDistance(route, fromIndex, toIndex) {
    if (route[fromIndex].distanceKm == null || route[toIndex].distanceKm == null) return null;
    const fromDistance = Number(route[fromIndex].distanceKm);
    const toDistance = Number(route[toIndex].distanceKm);
    if (Number.isFinite(fromDistance) && Number.isFinite(toDistance)) {
        return Math.max(0, toDistance - fromDistance);
    }
    return 0;
}

function quoteForCoach(coach, distanceKm) {
    const amount = Math.round((coach.baseFare + coach.farePerKm * distanceKm) * 100) / 100;
    return {
        currency: 'INR',
        distanceKm,
        baseFare: coach.baseFare,
        farePerKm: coach.farePerKm,
        amount
    };
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const getStations = async (req, res) => {
    const { q } = req.query;
    if (typeof q !== 'string' || q.trim().length > 100) {
        return res.status(400).json({ error: 'Enter a station search of up to 100 characters.' });
    }
    const term = q.trim();
    if (!term) return res.json([]);
    try {
        const pattern = new RegExp(escapeRegex(term), 'i');
        const trains = await Train.find({
            $or: [{ from: pattern }, { to: pattern }, { 'route.station': pattern }, { 'route.code': pattern }]
        }).select('from to route').lean();
        const matches = new Map();
        for (const train of trains) {
            for (const stop of getRoute(train)) {
                if (pattern.test(stop.station) || (stop.code && pattern.test(stop.code))) {
                    const key = stop.station.toLowerCase();
                    if (!matches.has(key)) matches.set(key, stop.station);
                }
            }
        }
        return res.json([...matches.values()].sort((a, b) => a.localeCompare(b)).slice(0, 20));
    } catch (err) {
        console.error('GET /api/trains/stations error:', err);
        return res.status(500).json({ error: 'Failed to find stations.' });
    }
};

const getTrainOptions = async (_req, res) => {
    try {
        const trains = await Train.find({}).select('id name from to -_id').lean();
        return res.json(trains);
    } catch (err) {
        console.error('GET /api/trains/options error:', err);
        return res.status(500).json({ error: 'Failed to load train options.' });
    }
};

// @desc    Get all trains with real-time available seat calculation
const getTrains = async (req, res) => {
    try {
        const { from, to, date, id, ids, region } = req.query;
        if (date && !isIsoDate(date)) {
            return res.status(400).json({ error: 'date must use YYYY-MM-DD format.' });
        }
        if (date && date < todayInIndia()) {
            return res.status(400).json({ error: 'Travel date cannot be in the past.' });
        }
        if ([from, to, id, ids, region].some(value => value != null && typeof value !== 'string')) {
            return res.status(400).json({ error: 'Train search parameters must be text.' });
        }
        const normalizedFrom = typeof from === 'string' ? from.trim().toLowerCase() : '';
        const normalizedTo = typeof to === 'string' ? to.trim().toLowerCase() : '';
        if (normalizedFrom && normalizedFrom === normalizedTo) {
            return res.status(400).json({ error: 'Departure and destination stations must be different.' });
        }
        const query = {};
        if (id) query.id = id;
        if (ids) {
            const requestedIds = ids.split(',').filter(Boolean);
            if (id || requestedIds.length > 50) {
                return res.status(400).json({ error: 'Choose up to 50 train IDs.' });
            }
            query.id = { $in: requestedIds };
        }
        if (region) query.region = region;
        const stationFilters = [
            [normalizedFrom, 'from'],
            [normalizedTo, 'to']
        ].filter(([value]) => value).map(([value, endpoint]) => {
            const pattern = new RegExp(`^${escapeRegex(value)}$`, 'i');
            return { $or: [{ [endpoint]: pattern }, { 'route.station': pattern }, { 'route.code': pattern }] };
        });
        if (stationFilters.length) query.$and = stationFilters;
        const trains = await Train.find(query).lean();
        const bookings = await Booking.find({ trainId: { $in: trains.map(train => train.id) } });
        const bookedMap = {};
        bookings.forEach(booking => {
            if (!booking.journey || !booking.coachId) {
                const key = `${booking.trainId}-${booking.seatClass}`;
                bookedMap[key] = (bookedMap[key] || 0) + booking.seatsBooked;
            }
        });

        const filtered = [];

        for (const train of trains) {
            if (date && train.runningDays?.length && !train.runningDays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) {
                continue;
            }
            const route = getRoute(train);
            let fromIndex = 0;
            let toIndex = route.length - 1;
            if (normalizedFrom || normalizedTo) {
                fromIndex = normalizedFrom
                    ? route.findIndex(stop => stop.station.toLowerCase() === normalizedFrom || (stop.code && stop.code.toLowerCase() === normalizedFrom))
                    : 0;
                toIndex = normalizedTo
                    ? route.findIndex(stop => stop.station.toLowerCase() === normalizedTo || (stop.code && stop.code.toLowerCase() === normalizedTo))
                    : route.length - 1;
                if (fromIndex < 0 || toIndex < 0 || fromIndex >= toIndex) continue;
            }

            const trainData = train;
            delete trainData.simulationBookings;
            trainData.route = route;
            const distanceKm = segmentDistance(route, fromIndex, toIndex);
            trainData.search = {
                fromStation: route[fromIndex].station,
                toStation: route[toIndex].station,
                fromStopIndex: fromIndex,
                toStopIndex: toIndex,
                travelDate: typeof date === 'string' ? date : null,
                distanceKm
            };

            trainData.seats = (trainData.seats || []).map(seat => {
                const legacyKey = `${train.id}-${seat.class}`;
                const available = typeof date === 'string'
                    ? 0
                    : Math.max(0, seat.total - (bookedMap[legacyKey] || 0));
                return { ...seat, available };
            });

            trainData.coaches = (trainData.coaches || []).map(coach => {
                const total = coach.layout?.berths?.length || 0;
                const { reservations, ...publicCoach } = coach;
                let available = total;
                if (typeof date === 'string') {
                    available = coach.layout.berths.filter(berth => {
                        const conflict = (reservations || []).some(reservation =>
                            reservation.serviceDate === date &&
                            reservation.seatId === berth.seatId &&
                            reservation.fromStopIndex < toIndex &&
                            reservation.toStopIndex > fromIndex
                        );
                        return !conflict;
                    }).length;
                }
                return { ...publicCoach, available, quote: quoteForCoach(coach, distanceKm) };
            });

            filtered.push(trainData);
        }
        
        res.json(filtered);
    } catch (err) {
        console.error('GET /api/trains error:', err);
        res.status(500).json({ error: 'Failed to fetch trains' });
    }
};

// @desc    Return a server-calculated fare for a selected journey
const getFareQuote = async (req, res) => {
    try {
        const { from, to, date, coach } = req.query;
        if (!from || !to) {
            return res.status(400).json({ error: 'from and to are required.' });
        }
        const normalizedFrom = String(from).trim().toLowerCase();
        const normalizedTo = String(to).trim().toLowerCase();
        if (normalizedFrom && normalizedFrom === normalizedTo) {
            return res.status(400).json({ error: 'Departure and destination stations must be different.' });
        }
        if (date && !isIsoDate(date)) {
            return res.status(400).json({ error: 'date must use YYYY-MM-DD format.' });
        }
        if (date && date < todayInIndia()) {
            return res.status(400).json({ error: 'Travel date cannot be in the past.' });
        }
        const train = await Train.findOne({ id: req.params.id });
        if (!train) return res.status(404).json({ error: 'Train not found.' });
        if (date && train.runningDays?.length && !train.runningDays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) {
            return res.status(400).json({ error: 'This train does not run on the selected date.' });
        }

        const route = getRoute(train);
        const fromIndex = route.findIndex(stop =>
            stop.station.toLowerCase() === normalizedFrom ||
            (stop.code && stop.code.toLowerCase() === normalizedFrom)
        );
        const toIndex = route.findIndex(stop =>
            stop.station.toLowerCase() === normalizedTo ||
            (stop.code && stop.code.toLowerCase() === normalizedTo)
        );
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= toIndex) {
            return res.status(400).json({ error: 'Choose a departure station before the destination station.' });
        }

        const selectedCoach = (train.coaches || []).find(item =>
            item.identifier === coach || item.type === coach
        );
        if (!selectedCoach) {
            return res.status(404).json({ error: 'Coach not found.' });
        }
        if (selectedCoach.identifier.startsWith('SIM-') && (fromIndex !== 0 || toIndex !== route.length - 1)) {
            return res.status(400).json({ error: 'This coach is available for the full origin-to-destination journey only.' });
        }

        const distanceKm = segmentDistance(route, fromIndex, toIndex);
        const available = date
            ? selectedCoach.layout.berths.filter(berth => !(selectedCoach.reservations || []).some(reservation =>
                reservation.serviceDate === date && reservation.seatId === berth.seatId &&
                reservation.fromStopIndex < toIndex && reservation.toStopIndex > fromIndex
            )).length
            : null;
        return res.json({
            trainId: train.id,
            fromStation: route[fromIndex].station,
            toStation: route[toIndex].station,
            travelDate: date || null,
            coach: {
                identifier: selectedCoach.identifier,
                type: selectedCoach.type,
                available
            },
            fare: quoteForCoach(selectedCoach, distanceKm)
        });
    } catch (err) {
        console.error('GET /api/trains/:id/quote error:', err);
        return res.status(500).json({ error: 'Failed to calculate fare.' });
    }
};

module.exports = {
    getStations,
    getTrainOptions,
    getTrains,
    getFareQuote,
};
