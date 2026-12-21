/**
 * Add missing sample trains and simulation coaches without replacing bookings.
 * Usage: node seed.js
 */
require('dotenv').config();
const connectDB = require('./db');
const Train = require('./models/Train');
const { regionalTrains } = require('./regional-schedules');
const { capitalTrains } = require('./capital-schedules');
const datasetSchedules = require('./dataset-schedules');
const { sampleCoaches } = require('./sample-coaches');

const illustrativeSource = 'Illustrative sample schedule; not a verified timetable';
const dailyRunningDays = [0, 1, 2, 3, 4, 5, 6];

function legacyTrains() {
    const trains = [
        ['Chennai Express', 'Chennai', 'Bangalore', '10:00 AM', '5:00 PM'],
        ['Mumbai Express', 'Mumbai', 'Tirunelveli', '11:00 AM', '6:00 PM'],
        ['Kochi Express', 'Kochi', 'Trivandrum', '12:00 PM', '7:00 PM'],
        ['Jaipur Express', 'Delhi', 'Jaipur', '6:15 AM', '12:00 PM'],
        ['Mysuru Express', 'Bengaluru', 'Mysuru', '7:00 AM', '10:00 AM'],
        ['Deccan Express', 'Hyderabad', 'Vijayawada', '8:30 AM', '2:30 PM'],
        ['Gujarat Express', 'Ahmedabad', 'Mumbai', '9:00 AM', '5:00 PM'],
        ['Odisha Express', 'Kolkata', 'Bhubaneswar', '6:30 AM', '2:30 PM'],
        ['Konkan Express', 'Pune', 'Goa', '5:00 PM', '4:00 AM'],
        ['Charminar Express', 'Chennai', 'Hyderabad', '6:45 PM', '8:00 AM'],
        ['Sabarmati Express', 'Mumbai', 'Ahmedabad', '7:30 PM', '5:30 AM'],
        ['Awadh Express', 'Lucknow', 'Delhi', '6:15 AM', '12:00 PM'],
        ['Malabar Express', 'Bengaluru', 'Kochi', '9:30 PM', '7:00 AM']
    ];
    return trains.map(([name, from, to, departure, arrival], index) => ({
        id: `train-${index + 1}`,
        name, from, to, departure, arrival,
        scheduleSource: illustrativeSource,
        seats: [],
        route: [],
        coaches: []
    }));
}

function seedTrains() {
    const datasetTrains = datasetSchedules.map(([number, name, from, to, departure, arrival, region]) => ({
        id: `schedule-${number}`,
        name: `${number} ${name}`,
        from, to, departure, arrival, region,
        scheduleSource: 'User-provided dataset snapshot; timetable not verified',
        seats: [],
        route: [],
        coaches: []
    }));
    return [...legacyTrains(), ...regionalTrains(), ...datasetTrains, ...capitalTrains()].map(train => ({
        ...train,
        runningDays: [...dailyRunningDays]
    }));
}

async function writeSeedTrains(trains) {
    const result = await Train.bulkWrite(
        trains.map((train) => ({
            updateOne: {
                filter: { id: train.id },
                update: { $setOnInsert: train },
                upsert: true
            }
        }))
    );
    await Train.updateMany(
        { id: { $in: trains.map(train => train.id) } },
        { $set: { runningDays: dailyRunningDays } }
    );
    await Train.updateMany(
        { id: { $in: legacyTrains().map(train => train.id) }, scheduleSource: { $exists: false } },
        { $set: { scheduleSource: illustrativeSource } }
    );
    let coachesAdded = 0;
    for (const coach of sampleCoaches()) {
        const update = await Train.updateMany(
            {
                id: { $in: trains.map(train => train.id) },
                'coaches.identifier': { $ne: coach.identifier }
            },
            { $push: { coaches: coach } }
        );
        coachesAdded += update.modifiedCount;
    }
    return { trainsAdded: result.upsertedCount, coachesAdded };
}

async function seed() {
    const trains = seedTrains();
    if (new Set(trains.map(train => train.id)).size !== trains.length) {
        throw new Error('Duplicate train id in seed data.');
    }
    await connectDB();

    try {
        const { trainsAdded, coachesAdded } = await writeSeedTrains(trains);
        console.log(
            `Seed complete: added ${trainsAdded} trains and ${coachesAdded} simulation coaches; seeded trains run daily in the simulation. Existing routes, coaches and bookings were preserved.`
        );
        process.exit(0);
    } catch (err) {
        console.error('Seed error:', err);
        process.exit(1);
    }
}

if (require.main === module) {
    seed().catch(err => {
        console.error('Seed error:', err);
        process.exit(1);
    });
}

module.exports = { legacyTrains, seedTrains, writeSeedTrains };
