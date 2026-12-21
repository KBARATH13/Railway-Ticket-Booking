const mongoose = require('mongoose');

const passengerSchema = new mongoose.Schema({
    seatId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    berthType: { type: String },
    preference: { type: String, enum: ['No Preference', 'Lower', 'Middle', 'Upper', 'Side Lower', 'Side Middle', 'Side Upper', 'Window', 'Aisle'], default: 'No Preference' }
});

const journeySchema = new mongoose.Schema({
    fromStation: String,
    toStation: String,
    fromStopIndex: Number,
    toStopIndex: Number,
    travelDate: String,
    serviceDate: String,
    departure: String,
    arrival: String,
    dayOffset: Number
}, { _id: false });

const fareSchema = new mongoose.Schema({
    currency: { type: String, default: 'INR' },
    distanceKm: { type: Number, default: null },
    baseFare: { type: Number, default: null },
    farePerKm: { type: Number, default: null },
    amount: { type: Number, required: true }
}, { _id: false });

const bookingSchema = new mongoose.Schema({
    bookingId: { type: String, required: true, unique: true },
    trainId: { type: String, required: true },
    trainName: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seatClass: { type: String, required: true },
    passengers: [passengerSchema],
    seatsBooked: { type: Number, required: true },
    bookedAt: { type: Date, default: Date.now },
    coachId: { type: String, default: null },
    coachType: { type: String, default: null },
    journey: { type: journeySchema, default: null },
    fare: { type: fareSchema, default: null }
});

module.exports = mongoose.model('Booking', bookingSchema);
