const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema({
    class: { type: String, required: true },
    totalRows: { type: Number, required: true }, // e.g. 10 rows
    seatsPerRow: { type: Number, required: true }, // e.g. 5 seats per row
    total: { type: Number, required: true }, // totalRows * seatsPerRow
    available: { type: Number, required: true }, // derived
    bookedSeats: [{ type: String }] // Array of seat IDs like "R1-S1", "R2-S3"
});

const stopSchema = new mongoose.Schema({
    station: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    arrival: { type: String, default: null },
    departure: { type: String, default: null },
    dayOffset: { type: Number, default: 0, min: 0 },
    distanceKm: { type: Number, required: true, min: 0 }
}, { _id: false });

const berthSchema = new mongoose.Schema({
    seatId: { type: String, required: true },
    position: { type: String, required: true },
    berthType: { type: String, enum: ['Lower', 'Middle', 'Upper', 'Side Lower', 'Side Middle', 'Side Upper', 'Window', 'Aisle', 'Other'], required: true },
    row: { type: Number, required: true, min: 1 },
    column: { type: Number, required: true, min: 1 }
}, { _id: false });

const layoutSchema = new mongoose.Schema({
    rows: { type: Number, required: true, min: 1 },
    columns: { type: Number, required: true, min: 1 },
    berths: [berthSchema]
}, { _id: false });

const reservationSchema = new mongoose.Schema({
    bookingId: { type: String, required: true },
    serviceDate: { type: String, required: true },
    fromStopIndex: { type: Number, required: true, min: 0 },
    toStopIndex: { type: Number, required: true, min: 1 },
    seatId: { type: String, required: true }
}, { _id: false });

const coachSchema = new mongoose.Schema({
    identifier: { type: String, required: true },
    type: { type: String, enum: ['Sleeper', 'AC 1', 'AC 2', 'AC 3', 'Seating', 'Sleeper (SL)', 'AC Chair Car (CC)', 'AC 1 (1A)', 'AC Economy (3E)'], required: true },
    baseFare: { type: Number, required: true, min: 0 },
    farePerKm: { type: Number, required: true, min: 0 },
    layout: { type: layoutSchema, required: true },
    reservations: [reservationSchema]
}, { _id: false });

const trainSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    departure: { type: String, required: true },
    arrival: { type: String, required: true },
    runningDays: { type: [Number], default: undefined },
    region: { type: String },
    scheduleSource: { type: String },
    seats: [seatSchema],
    route: [stopSchema],
    coaches: [coachSchema],
    simulationBookings: [{
        bookingId: { type: String, required: true },
        trainId: { type: String, required: true },
        trainName: { type: String, required: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        seatClass: { type: String, required: true },
        coachId: { type: String, required: true },
        coachType: { type: String, required: true },
        passengers: [{ seatId: String, name: String, berthType: String, preference: String }],
        seatsBooked: { type: Number, required: true },
        bookedAt: { type: Date, required: true },
        journey: { type: mongoose.Schema.Types.Mixed, required: true },
        fare: { type: mongoose.Schema.Types.Mixed, required: true }
    }]
});

module.exports = mongoose.model('Train', trainSchema);
