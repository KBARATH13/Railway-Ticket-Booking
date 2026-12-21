// Timetable snapshots, not live services. Each row is one direction.
// The TAG lists supply times and running days; the Garib Rath times are
// separately sourced because its TAG index contains endpoints only.
const TAG = 'Trains at a Glance 2026, secondary transcription';
const GARIB_RATH = 'Indian Railways TAG 2026 index; ixigo and Etrain timetable snapshots';

const schedules = [
    // North to south and south to north
    ['12432', 'Rajdhani Express', 'H. Nizamuddin', 'Thiruvananthapuram', '06:16', '23:35', [0, 2, 3], 'north-south'],
    ['12431', 'Rajdhani Express', 'Thiruvananthapuram', 'H. Nizamuddin', '19:15', '12:30', [2, 4, 5], 'south-north'],
    ['12434', 'Rajdhani Express', 'H. Nizamuddin', 'MGR Chennai Central', '15:35', '21:00', [3, 5], 'north-south'],
    ['12433', 'Rajdhani Express', 'MGR Chennai Central', 'H. Nizamuddin', '06:05', '10:30', [0, 5], 'south-north'],
    ['22692', 'Rajdhani Express', 'H. Nizamuddin', 'KSR Bengaluru', '19:50', '05:20', [0, 1, 2, 3, 4, 5, 6], 'north-south'],
    ['22691', 'Rajdhani Express', 'KSR Bengaluru', 'H. Nizamuddin', '20:00', '05:30', [0, 1, 2, 3, 4, 5, 6], 'south-north'],
    ['12270', 'Duronto Express', 'H. Nizamuddin', 'MGR Chennai Central', '15:55', '21:00', [2, 6], 'north-south'],
    ['12269', 'Duronto Express', 'MGR Chennai Central', 'H. Nizamuddin', '06:35', '10:40', [1, 5], 'south-north'],
    ['12214', 'Duronto Express', 'Delhi Sarai Rohilla', 'Yesvantpur', '22:10', '08:20', [1], 'north-south'],
    ['12213', 'Duronto Express', 'Yesvantpur', 'Delhi Sarai Rohilla', '23:40', '07:35', [6], 'south-north'],

    // East to west and west to east
    ['12222', 'Duronto Express', 'Howrah', 'Pune', '05:35', '09:40', [4, 6], 'east-west'],
    ['12221', 'Duronto Express', 'Pune', 'Howrah', '15:15', '20:40', [1, 6], 'west-east'],
    ['12262', 'Duronto Express', 'Howrah', 'Chhatrapati Shivaji Maharaj (T)', '05:35', '08:15', [1, 2, 3, 5], 'east-west'],
    ['12261', 'Duronto Express', 'Chhatrapati Shivaji Maharaj (T)', 'Howrah', '17:15', '20:40', [0, 2, 3, 4], 'west-east'],
    ['20822', 'Humsafar Express', 'Santragachi', 'Pune', '17:55', '02:45', [6], 'east-west'],
    ['20821', 'Humsafar Express', 'Pune', 'Santragachi', '10:40', '19:00', [1], 'west-east'],
    ['15559', 'Antyodaya Express', 'Darbhanga', 'Ahmedabad', '16:35', '07:20', [3], 'east-west'],
    ['15560', 'Antyodaya Express', 'Ahmedabad', 'Darbhanga', '21:05', '08:40', [5], 'west-east'],
    ['22563', 'Antyodaya Express', 'Jaynagar', 'Udhna', '23:50', '09:35', [5], 'east-west'],
    ['22564', 'Antyodaya Express', 'Udhna', 'Jaynagar', '08:35', '18:30', [0], 'west-east'],

    // East to south and south to east
    ['12245', 'Duronto Express', 'Howrah', 'SMVT Bengaluru', '10:40', '15:45', [0, 2, 3, 5, 6], 'east-south'],
    ['12246', 'Duronto Express', 'SMVT Bengaluru', 'Howrah', '11:15', '17:05', [0, 1, 2, 4, 5], 'south-east'],
    ['20889', 'Humsafar Express', 'Howrah', 'Tirupati', '12:30', '14:45', [6], 'east-south'],
    ['20890', 'Humsafar Express', 'Tirupati', 'Howrah', '16:10', '19:00', [0], 'south-east'],
    ['22887', 'Humsafar Express', 'Howrah', 'SMVT Bengaluru', '12:30', '19:50', [2], 'east-south'],
    ['22888', 'Humsafar Express', 'SMVT Bengaluru', 'Howrah', '10:15', '19:00', [4], 'south-east'],
    ['22833', 'Humsafar Express', 'Bhubaneswar', 'SMVT Bengaluru', '12:10', '12:45', [3], 'east-south'],
    ['22834', 'Humsafar Express', 'SMVT Bengaluru', 'Bhubaneswar', '16:40', '18:15', [4], 'south-east'],
    ['22841', 'Antyodaya Express', 'Santragachi', 'Tambaram', '17:55', '22:00', [1], 'east-south'],
    ['22842', 'Antyodaya Express', 'Tambaram', 'Santragachi', '07:15', '10:55', [3], 'south-east'],

    // West to south and south to west
    ['12219', 'Duronto Express', 'Lokmanya Tilak (T)', 'Secunderabad', '23:05', '11:05', [3, 6], 'west-south'],
    ['12220', 'Duronto Express', 'Secunderabad', 'Lokmanya Tilak (T)', '23:05', '11:00', [2, 5], 'south-west'],
    ['12223', 'Duronto Express', 'Lokmanya Tilak (T)', 'Ernakulam', '20:50', '18:50', [2, 6], 'west-south'],
    ['12224', 'Duronto Express', 'Ernakulam', 'Lokmanya Tilak (T)', '21:30', '18:15', [0, 3], 'south-west'],
    ['22920', 'Humsafar Express', 'Ahmedabad', 'MGR Chennai Central', '09:40', '15:25', [1], 'west-south'],
    ['22919', 'Humsafar Express', 'MGR Chennai Central', 'Ahmedabad', '16:00', '21:15', [3], 'south-west'],
    ['20924', 'Humsafar Express', 'Gandhidham', 'Tirunelveli', '04:50', '23:35', [1], 'west-south'],
    ['20923', 'Humsafar Express', 'Tirunelveli', 'Gandhidham', '08:00', '02:35', [4], 'south-west'],
    ['12201', 'Garib Rath Express', 'Lokmanya Tilak (T)', 'Thiruvananthapuram North', '16:45', '20:25', [1, 5], 'west-south', GARIB_RATH],
    ['12202', 'Garib Rath Express', 'Thiruvananthapuram North', 'Lokmanya Tilak (T)', '09:10', '11:45', [0, 4], 'south-west', GARIB_RATH]
];

function regionalTrains() {
    return schedules.map(([number, name, from, to, departure, arrival, runningDays, region, source = TAG]) => ({
        id: `schedule-${number}`,
        name: `${number} ${from} - ${to} ${name}`,
        from,
        to,
        departure,
        arrival,
        runningDays,
        region,
        scheduleSource: source,
        seats: [],
        route: [],
        coaches: []
    }));
}

module.exports = { regionalTrains };
