function makeCoach(identifier, type, fare, rows, positions) {
    const berths = [];
    for (let row = 1; row <= rows; row += 1) {
        positions.forEach((berthType, column) => {
            berths.push({
                seatId: String(berths.length + 1),
                position: `${type === 'AC Chair Car (CC)' ? 'Row' : 'Bay'} ${row}, position ${column + 1}`,
                berthType,
                row,
                column: column + 1
            });
        });
    }
    return {
        identifier,
        type,
        baseFare: fare,
        farePerKm: 0,
        layout: { rows, columns: positions.length, berths },
        reservations: []
    };
}

function sampleCoaches() {
    return [
        makeCoach('SIM-SL', 'Sleeper (SL)', 500, 8,
            ['Lower', 'Middle', 'Upper', 'Lower', 'Middle', 'Upper', 'Side Lower', 'Side Upper']),
        makeCoach('SIM-CC', 'AC Chair Car (CC)', 400, 10,
            ['Window', 'Middle', 'Aisle', 'Aisle', 'Window']),
        makeCoach('SIM-1A', 'AC 1 (1A)', 1200, 4,
            ['Lower', 'Upper', 'Lower', 'Upper']),
        makeCoach('SIM-3E', 'AC Economy (3E)', 700, 8,
            ['Lower', 'Middle', 'Upper', 'Lower', 'Middle', 'Upper', 'Side Lower', 'Side Middle', 'Side Upper'])
    ];
}

module.exports = { sampleCoaches };
