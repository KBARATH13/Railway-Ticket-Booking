// Chandigarh is the shared capital of Haryana and Punjab.
const capitals = [
    ['Amaravati', 'south'],
    ['Itanagar', 'east'],
    ['Dispur', 'east'],
    ['Patna', 'east'],
    ['Raipur', 'central'],
    ['Panaji', 'west'],
    ['Gandhinagar', 'west'],
    ['Chandigarh', 'north'],
    ['Shimla', 'north'],
    ['Ranchi', 'east'],
    ['Bengaluru', 'south'],
    ['Thiruvananthapuram', 'south'],
    ['Bhopal', 'central'],
    ['Mumbai', 'west'],
    ['Imphal', 'east'],
    ['Shillong', 'east'],
    ['Aizawl', 'east'],
    ['Kohima', 'east'],
    ['Bhubaneswar', 'east'],
    ['Jaipur', 'north'],
    ['Gangtok', 'east'],
    ['Chennai', 'south'],
    ['Hyderabad', 'south'],
    ['Agartala', 'east'],
    ['Lucknow', 'north'],
    ['Dehradun', 'north'],
    ['Kolkata', 'east']
];

function capitalTrains() {
    return capitals.flatMap(([from, fromRegion]) =>
        capitals.filter(([to]) => to !== from).flatMap(([to, toRegion]) =>
            [
                ['1', '08:00', '20:00'],
                ['2', '18:00', '06:00']
            ].map(([number, departure, arrival]) => ({
                id: `capital-${from.toLowerCase()}-${to.toLowerCase()}-${number}`,
                name: `${from} Express ${number}`,
                from,
                to,
                departure,
                arrival,
                region: `${fromRegion}-${toRegion}`,
                scheduleSource: 'Illustrative sample schedule; not a verified timetable',
                seats: [],
                route: [],
                coaches: []
            }))
        )
    );
}

module.exports = { capitals, capitalTrains };
