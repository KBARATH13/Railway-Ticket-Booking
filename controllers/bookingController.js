const { randomUUID } = require('node:crypto');
const Train = require('../models/Train');
const Booking = require('../models/Booking');
const { isIsoDate, todayInIndia } = require('../travel-date');

function generateBookingId() {
    const timestamp = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `BRK-${timestamp}-${rand}`;
}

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
    return Number.isFinite(fromDistance) && Number.isFinite(toDistance)
        ? Math.max(0, toDistance - fromDistance)
        : 0;
}

function fareForCoach(coach, distanceKm) {
    return {
        currency: 'INR',
        distanceKm,
        baseFare: coach.baseFare,
        farePerKm: coach.farePerKm,
        amount: Math.round((coach.baseFare + coach.farePerKm * distanceKm) * 100) / 100
    };
}

async function allocateLegacy(train, seatDoc, passengers) {
    const numSeats = passengers.length;
    if (seatDoc.available < numSeats) return null;

    const bookedSet = new Set(seatDoc.bookedSeats || []);
    const assignedSeats = [];
    for (let row = 1; row <= seatDoc.totalRows && assignedSeats.length < numSeats; row += 1) {
        for (let column = 1; column <= seatDoc.seatsPerRow && assignedSeats.length < numSeats; column += 1) {
            const seatId = `R${row}-S${column}`;
            if (!bookedSet.has(seatId)) assignedSeats.push(seatId);
        }
    }
    if (assignedSeats.length !== numSeats) return null;

    const updated = await Train.findOneAndUpdate(
        {
            _id: train._id,
            seats: {
                $elemMatch: {
                    class: seatDoc.class,
                    available: { $gte: numSeats },
                    bookedSeats: { $nin: assignedSeats }
                }
            }
        },
        {
            $push: { 'seats.$.bookedSeats': { $each: assignedSeats } },
            $inc: { 'seats.$.available': -numSeats }
        },
        { new: true }
    );
    return updated ? assignedSeats : null;
}

function normalizePassengers(passengers) {
    if (!Array.isArray(passengers) || passengers.length === 0 || passengers.length > 10) return null;
    return passengers.map((passenger) => {
        if (typeof passenger === 'string') {
            return { name: passenger.trim(), preference: 'No Preference' };
        }
        return {
            name: typeof passenger?.name === 'string' ? passenger.name.trim() : '',
            preference: typeof passenger?.preference === 'string' ? passenger.preference : 'No Preference'
        };
    });
}

async function createModernBooking(req, res, train, coach, route, fromIndex, toIndex, travelDate, passengerInputs) {
    const total = coach.layout.berths.length;
    if (passengerInputs.length > total) {
        return res.status(409).json({ error: `This coach has only ${total} berths.` });
    }

    const occupied = new Set();
    for (const reservation of coach.reservations || []) {
        if (
            reservation.serviceDate === travelDate &&
            reservation.fromStopIndex < toIndex &&
            reservation.toStopIndex > fromIndex
        ) occupied.add(reservation.seatId);
    }

    const availableBerths = coach.layout.berths.filter(berth => !occupied.has(berth.seatId));
    if (availableBerths.length < passengerInputs.length) {
        return res.status(409).json({
            error: `Only ${availableBerths.length} berth(s) are available for this journey segment.`
        });
    }

    const assigned = [];
    for (const passenger of passengerInputs) {
        let berth = null;
        if (passenger.preference && passenger.preference !== 'No Preference') {
            berth = availableBerths.find(item =>
                item.berthType === passenger.preference &&
                !assigned.some(existing => existing.seatId === item.seatId)
            );
        }
        if (!berth) {
            berth = availableBerths.find(item =>
                !assigned.some(existing => existing.seatId === item.seatId)
            );
        }
        if (!berth) break;
        assigned.push(berth);
    }
    if (assigned.length !== passengerInputs.length) {
        return res.status(409).json({ error: 'No berth could be allocated for this journey.' });
    }

    const distanceKm = segmentDistance(route, fromIndex, toIndex);
    const fare = fareForCoach(coach, distanceKm);
    const isSimulation = coach.identifier.startsWith('SIM-');
    const bookingId = isSimulation ? `SIM-${randomUUID()}` : generateBookingId();
    const passengerDocs = passengerInputs.map((passenger, index) => ({
        seatId: assigned[index].seatId,
        name: passenger.name,
        berthType: assigned[index].berthType,
        preference: passenger.preference
    }));

    const booking = new Booking({
        bookingId,
        trainId: train.id,
        trainName: train.name,
        user: req.user._id,
        seatClass: coach.type,
        coachId: coach.identifier,
        coachType: coach.type,
        passengers: passengerDocs,
        seatsBooked: passengerDocs.length,
        journey: {
            fromStation: route[fromIndex].station,
            toStation: route[toIndex].station,
            fromStopIndex: fromIndex,
            toStopIndex: toIndex,
            travelDate,
            serviceDate: travelDate,
            departure: route[fromIndex].departure || train.departure,
            arrival: route[toIndex].arrival || train.arrival,
            dayOffset: route[toIndex].dayOffset ?? null
        },
        fare: isSimulation ? { ...fare, amount: fare.amount * passengerDocs.length } : fare
    });

    const additions = assigned.map((berth) => ({
        bookingId,
        serviceDate: travelDate,
        fromStopIndex: fromIndex,
        toStopIndex: toIndex,
        seatId: berth.seatId
    }));

    if (isSimulation) {
        await booking.validate();
        const updated = await Train.findOneAndUpdate(
            {
                _id: train._id,
                coaches: {
                    $elemMatch: {
                        identifier: coach.identifier,
                        reservations: {
                            $not: {
                                $elemMatch: {
                                    seatId: { $in: assigned.map(berth => berth.seatId) },
                                    serviceDate: travelDate,
                                    fromStopIndex: { $lt: toIndex },
                                    toStopIndex: { $gt: fromIndex }
                                }
                            }
                        }
                    }
                }
            },
            {
                $push: {
                    'coaches.$[coach].reservations': { $each: additions },
                    simulationBookings: booking.toObject()
                }
            },
            { arrayFilters: [{ 'coach.identifier': coach.identifier }], new: true, runValidators: true }
        );
        if (!updated) {
            return res.status(409).json({ error: 'Those seats are no longer available. Please try again.' });
        }
        const bookedSeats = updated.coaches.find(item => item.identifier === coach.identifier).reservations
            .filter(reservation => reservation.serviceDate === travelDate &&
                reservation.fromStopIndex < toIndex && reservation.toStopIndex > fromIndex)
            .map(reservation => reservation.seatId);
        return res.status(201).json({
            message: 'Booking confirmed.',
            booking: {
                ...booking.toObject(),
                from: route[fromIndex].station,
                to: route[toIndex].station,
                departure: route[fromIndex].departure || train.departure,
                arrival: route[toIndex].arrival || train.arrival,
                travelDate,
                serviceDate: travelDate,
                allBookedSeats: bookedSeats,
                layout: coach.layout
            }
        });
    }

    await booking.save();
    for (const reservation of additions) {
        const updated = await Train.findOneAndUpdate(
            {
                _id: train._id,
                coaches: {
                    $elemMatch: {
                        identifier: coach.identifier,
                        reservations: {
                            $not: {
                                $elemMatch: {
                                    seatId: reservation.seatId,
                                    serviceDate: reservation.serviceDate,
                                    fromStopIndex: { $lt: reservation.toStopIndex },
                                    toStopIndex: { $gt: reservation.fromStopIndex }
                                }
                            }
                        }
                    }
                }
            },
            { $push: { 'coaches.$[coach].reservations': reservation } },
            { arrayFilters: [{ 'coach.identifier': coach.identifier }], new: true }
        );
        if (!updated) {
            await Booking.deleteOne({ _id: booking._id });
            await Train.updateOne(
                { _id: train._id, 'coaches.identifier': coach.identifier },
                { $pull: { 'coaches.$.reservations': { bookingId } } }
            );
            return res.status(409).json({ error: 'That berth was just booked. Please try again.' });
        }
    }

    const updatedTrain = await Train.findById(train._id);
    const layout = coach.layout;
    const allBookedSeats = (updatedTrain.coaches.find(item => item.identifier === coach.identifier)?.reservations || [])
        .filter(reservation => reservation.serviceDate === travelDate)
        .map(reservation => reservation.seatId);

    return res.status(201).json({
        message: 'Booking confirmed!',
        booking: {
            bookingId: booking.bookingId,
            trainName: booking.trainName,
            trainId: train.id,
            from: route[fromIndex].station,
            to: route[toIndex].station,
            departure: route[fromIndex].departure || train.departure,
            arrival: route[toIndex].arrival || train.arrival,
            travelDate,
            serviceDate: travelDate,
            coachId: coach.identifier,
            seatClass: coach.type,
            seatsBooked: passengerDocs.length,
            passengers: passengerDocs,
            fare,
            bookedAt: booking.bookedAt,
            allBookedSeats,
            layout,
            journey: booking.journey
        }
    });
}

const createBooking = async (req, res) => {
    const { trainId, seatClass, passengers: rawPassengers, coachId, from, to, travelDate, journey } = req.body;
    const passengerInputs = normalizePassengers(rawPassengers);

    if (!trainId || !passengerInputs) {
        return res.status(400).json({ error: 'trainId and passengers[] are required.' });
    }
    if (passengerInputs.some(passenger => !passenger.name)) {
        return res.status(400).json({ error: 'Passenger names are required.' });
    }
    const preferences = ['No Preference', 'Lower', 'Middle', 'Upper', 'Side Lower', 'Side Middle', 'Side Upper', 'Window', 'Aisle'];
    if (passengerInputs.some(passenger => !preferences.includes(passenger.preference))) {
        return res.status(400).json({ error: 'Invalid seat preference.' });
    }
    const departureStation = from || journey?.fromStation;
    const destinationStation = to || journey?.toStation;
    if (typeof departureStation === 'string' && typeof destinationStation === 'string' &&
        departureStation.trim() && departureStation.trim().toLowerCase() === destinationStation.trim().toLowerCase()) {
        return res.status(400).json({ error: 'Departure and destination stations must be different.' });
    }
    const requestedDate = travelDate || journey?.travelDate;
    if (requestedDate && !isIsoDate(requestedDate)) {
        return res.status(400).json({ error: 'travelDate must use YYYY-MM-DD format.' });
    }
    if (requestedDate && requestedDate < todayInIndia()) {
        return res.status(400).json({ error: 'Travel date cannot be in the past.' });
    }

    try {
        const train = await Train.findOne({ id: trainId });
        if (!train) return res.status(404).json({ error: `Train "${trainId}" not found.` });

        const usesModernJourney = Array.isArray(train.coaches) && train.coaches.some(coach =>
            coach.identifier === coachId ||
            (!coachId && !train.seats.some(seat => seat.class === seatClass) && coach.type === seatClass)
        );

        if (usesModernJourney) {
            const route = getRoute(train);
            const selectedDate = travelDate || journey?.travelDate;
            if (!departureStation || !destinationStation || !selectedDate) {
                return res.status(400).json({ error: 'from, to, and travelDate are required.' });
            }
            if (train.runningDays?.length && !train.runningDays.includes(new Date(`${selectedDate}T00:00:00Z`).getUTCDay())) {
                return res.status(400).json({ error: 'This train does not run on the selected date.' });
            }

            const normalizedFrom = String(departureStation).trim().toLowerCase();
            const normalizedTo = String(destinationStation).trim().toLowerCase();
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

            const coach = train.coaches.find(item =>
                item.identifier === (coachId || seatClass) ||
                item.type === (coachId || seatClass)
            );
            if (!coach) return res.status(404).json({ error: 'Coach not found.' });
            if (coach.identifier.startsWith('SIM-') && (fromIndex !== 0 || toIndex !== route.length - 1)) {
                return res.status(400).json({ error: 'This coach is available for the full origin-to-destination journey only.' });
            }
            return createModernBooking(req, res, train, coach, route, fromIndex, toIndex, selectedDate, passengerInputs);
        }

        if (!seatClass) {
            return res.status(400).json({ error: 'seatClass is required.' });
        }
        const seatDoc = train.seats.find(seat => seat.class === seatClass);
        if (!seatDoc) return res.status(404).json({ error: `Class "${seatClass}" not found.` });

        const assignedSeats = await allocateLegacy(train, seatDoc, passengerInputs);
        if (!assignedSeats) {
            return res.status(409).json({ error: 'Not enough seats available for this train.' });
        }
        const passengerDocs = passengerInputs.map((passenger, index) => ({
            seatId: assignedSeats[index],
            name: passenger.name,
            preference: passenger.preference
        }));
        const booking = new Booking({
            bookingId: generateBookingId(),
            trainId: train.id,
            trainName: train.name,
            user: req.user._id,
            seatClass,
            passengers: passengerDocs,
            seatsBooked: passengerDocs.length
        });
        await booking.save();

        return res.status(201).json({
            message: 'Booking confirmed!',
            booking: {
                bookingId: booking.bookingId,
                trainName: booking.trainName,
                trainId: train.id,
                from: train.from,
                to: train.to,
                departure: train.departure,
                arrival: train.arrival,
                seatClass: booking.seatClass,
                seatsBooked: booking.seatsBooked,
                passengers: booking.passengers,
                bookedAt: booking.bookedAt,
                allBookedSeats: (await Train.findById(train._id)).seats.find(seat => seat.class === seatClass).bookedSeats,
                totalRows: seatDoc.totalRows,
                seatsPerRow: seatDoc.seatsPerRow
            }
        });
    } catch (err) {
        console.error('createBooking error:', err);
        return res.status(500).json({ error: 'Booking failed. Please try again.' });
    }
};

const getBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({ user: req.user._id }).sort({ bookedAt: -1 });
        const trains = await Train.find({ 'simulationBookings.user': req.user._id }).select('simulationBookings');
        const simulated = trains.flatMap(train => train.simulationBookings
            .filter(booking => booking.user.equals(req.user._id))
            .map(booking => booking.toObject()));
        res.json([...bookings.map(booking => booking.toObject()), ...simulated]
            .sort((a, b) => new Date(b.bookedAt) - new Date(a.bookedAt)));
    } catch (err) {
        console.error('getBookings error:', err);
        res.status(500).json({ error: 'Failed to load bookings.' });
    }
};

module.exports = { createBooking, getBookings };
