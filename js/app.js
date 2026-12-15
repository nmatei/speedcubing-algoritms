var SpeedCubing = {
    settings: {
        icons: false,
        listType: 'all', // all | favorites | known | learn
        sort: 'default', // default | slow
        show: {
            F2L: true,
            OLL: true,
            PLL: true
        },
        favorites: [],
        known: [],
        times: {}, // {'OLL-22': [average in ms, number of solves]}
        cube: '3x3', // the cube of the simple timer, a key of SpeedCubing.cubes
        sessions: {}, // {'3x3': [solves]} of the simple timer, kept until a reset; a solve: see SpeedCubing.solveTime
        faceSize: 3 // the size of the Face view
    },
    alg: {},
    page: 'algorithms', // algorithms | face | report | login
    pages: {algorithms: 'Algorithms', face: 'Face', report: 'Report', login: 'Login'},
    timer: {
        id: null, // algorithm name, null for the simple timer
        state: 'idle', // idle | holding | ready | running | stopped
        back: 'idle',
        start: 0,
        ms: 0,
        hold: null,
        tick: null,
        wakeLock: null,
        editing: false // the solves of the session can be changed or deleted
    },
    // 7 segment digits (LCD look): the polygon of each segment and the segments of each digit
    segments: {
        a: '1.3,1 2.3,0 7.7,0 8.7,1 7.7,2 2.3,2',
        b: '9,1.3 10,2.3 10,7.7 9,8.7 8,7.7 8,2.3',
        c: '9,9.3 10,10.3 10,15.7 9,16.7 8,15.7 8,10.3',
        d: '1.3,17 2.3,16 7.7,16 8.7,17 7.7,18 2.3,18',
        e: '1,9.3 2,10.3 2,15.7 1,16.7 0,15.7 0,10.3',
        f: '1,1.3 2,2.3 2,7.7 1,8.7 0,7.7 0,2.3',
        g: '1.3,9 2.3,8 7.7,8 8.7,9 7.7,10 2.3,10'
    },
    digits: ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'],
    timerHints: {
        idle: 'Hold (screen or Space), then release to start',
        holding: 'Keep holding...',
        ready: 'Release to start',
        running: 'Tap or press any key to stop',
        stopped: 'Hold (screen or Space), then release to start'
    },

    // the cubes of the simple timer: the number of moves in a scramble and the moves on each of the 3 axes
    cubes: {
        '2x2': {length: 9, moves: [['U'], ['R'], ['F']]},
        '3x3': {length: 20, moves: [['U', 'D'], ['L', 'R'], ['F', 'B']]},
        '4x4': {length: 40, moves: [['U', 'D', 'Uw'], ['L', 'R', 'Rw'], ['F', 'B', 'Fw']]},
        '5x5': {length: 60, long: true, moves: [['U', 'D', 'Uw', 'Dw'], ['L', 'R', 'Lw', 'Rw'], ['F', 'B', 'Fw', 'Bw']]},
        '6x6': {length: 80, long: true, moves: [['U', 'D', 'Uw', 'Dw', '3Uw'], ['L', 'R', 'Lw', 'Rw', '3Rw'], ['F', 'B', 'Fw', 'Bw', '3Fw']]},
        '7x7': {length: 100, long: true, moves: [['U', 'D', 'Uw', 'Dw', '3Uw', '3Dw'], ['L', 'R', 'Lw', 'Rw', '3Lw', '3Rw'], ['F', 'B', 'Fw', 'Bw', '3Fw', '3Bw']]},
        '3x3 OH': {length: 20, moves: [['U', 'D'], ['L', 'R'], ['F', 'B']]},
        'Megaminx': {long: true},
        // turns: the ends a move can have, when not all 3; tips: turned at the end, each one or not
        'Pyraminx': {length: 10, turns: ['', '’'], moves: [['U'], ['L'], ['R'], ['B']], tips: ['u', 'l', 'r', 'b']},
        'Skewb': {length: 10, turns: ['', '’'], moves: [['R'], ['U'], ['L'], ['B']]},
        'Square-1': {},
        'Clock': {}
    },

    faceColors: ['#f1efe2', '#07f104', '#ffff00', '#ffa500', '#ff2c0a', '#0082df'],

    get: function(id) {
        return SpeedCubing.algKeys[id];
    },

    getScramble: function(algorithm) {
        var scramble = $('<span>' + algorithm.f + '</span>').text().replace(/[\(\)]/gi, '').split(/\s+/);
        scramble.reverse();
        scramble = scramble.map(function (move) {
            if(!move.endsWith('2')) {
                if (move.indexOf('’') !== -1) {
                    move = move.replace('’', '');
                } else {
                    move += '’';
                }
            }
            return move;
        });
        scramble = (algorithm.scramble ? (' *' + algorithm.scramble + ' / ') : '') + scramble.join(' ');
        return scramble;
    },

    init: function() {
        var appSettings = localStorage.getItem('app-settings');
        if(appSettings !== null){
            appSettings = JSON.parse(appSettings);
            $.extend(SpeedCubing.settings, appSettings);
        }
        //console.debug('app settings', SpeedCubing.settings);

        // current states
        $('body').toggleClass('f-icons', SpeedCubing.settings.icons);
        SpeedCubing.showOptions();

        // migrate old settings
        var filters = SpeedCubing.settings.filters;
        if (filters) {
            delete SpeedCubing.settings.filters;
            delete SpeedCubing.settings.filtered;
            SpeedCubing.save({
                favorites: filters
            });
        }
        var session = SpeedCubing.settings.session;
        if (session) {
            delete SpeedCubing.settings.session;
            SpeedCubing.settings.sessions['3x3'] = session;
            SpeedCubing.save({});
        }

        if (!SpeedCubing.cubes[SpeedCubing.settings.cube]) {
            SpeedCubing.settings.cube = '3x3';
        }

        if (!(SpeedCubing.settings.faceSize >= 2 && SpeedCubing.settings.faceSize <= 7)) {
            SpeedCubing.settings.faceSize = 3;
        }
    },

    // what #cube picks: 'cube' in the simple timer, 'size' on the Face page, '' when it is hidden
    cubeMode: function() {
        if ($('body').hasClass('f-timer')) {
            return SpeedCubing.timer.id ? '' : 'cube';
        }
        return SpeedCubing.page === 'face' ? 'size' : '';
    },

    // the chip and the options of #cube, closed
    showCube: function() {
        var mode = SpeedCubing.cubeMode(),
            value = mode === 'size' ? SpeedCubing.settings.faceSize + '' : SpeedCubing.settings.cube,
            names = mode === 'size' ? [2, 3, 4, 5, 6, 7] : Object.keys(SpeedCubing.cubes);
        SpeedCubing.toggleCube(false);
        $('body').toggleClass('f-cube', !!mode);
        if (!mode) {
            return;
        }
        $('#cube-chip').text(mode === 'size' ? value + 'x' + value : value);
        $('#cube-options').html(names.map(function (name) {
            name += '';
            return [
                '<label class="f-check f-option">',
                    '<input type="radio" name="option-cube" value="' + name + '" autocomplete="off"' + (name === value ? ' checked' : '') + '>',
                    '<span>' + (mode === 'size' ? name + 'x' + name : name) + '</span>',
                '</label>'
            ].join('');
        }).join(''));
    },

    // open: true or false; without it the panel is switched
    toggleCube: function(open) {
        $('body').toggleClass('f-cubes', open);
    },

    // value: a key of SpeedCubing.cubes in the simple timer, a size on the Face page
    setCube: function(value) {
        if (SpeedCubing.cubeMode() === 'size') {
            if (value * 1 !== SpeedCubing.settings.faceSize) {
                SpeedCubing.save({faceSize: value * 1});
                SpeedCubing.scrambleFace();
            }
        } else if (value !== SpeedCubing.settings.cube) {
            SpeedCubing.save({cube: value});
            SpeedCubing.timer.ms = 0;
            $('#timer-time').html(SpeedCubing.timeDigits(0));
            SpeedCubing.showSession();
            SpeedCubing.showTimerInfo();
            SpeedCubing.setTimerState('idle');
            SpeedCubing.setTimerEditing(false);
        }
        SpeedCubing.showCube();
    },

    // the inputs of #filters, from the settings
    showOptions: function() {
        var settings = SpeedCubing.settings;
        $('#option-icons').prop('checked', settings.icons);
        $('#option-text').prop('checked', !settings.icons);
        $('#filters input[name="option-show"]').prop('checked', false);
        $('#option-show-' + settings.listType).prop('checked', true);
        $('#option-sort-' + settings.sort).prop('checked', true);
        $.each(settings.show, function(key, visible) {
            $('#option-' + key).prop('checked', visible);
        });
    },

    // a chip of #filter-bar; its x sets the input to checked
    chip: function(text, option, checked) {
        return [
            '<span class="f-chip">', text,
                '<button type="button" class="f-chip-x" data-option="', option, '" data-checked="', checked, '" aria-label="Remove">&times;</button>',
            '</span>'
        ].join('');
    },

    // the chips of what is selected and the number of algorithms shown
    showFilters: function(count) {
        var settings = SpeedCubing.settings,
            labels = {favorites: '★ Favorites', known: '✓ Known', learn: '○ To learn'},
            chips = [],
            sets = [],
            total = 0;
        ['F2L', 'OLL', 'PLL'].forEach(function (key) {
            total += (SpeedCubing.alg[key] || []).length;
            if (settings.show[key]) {
                sets.push(key);
            }
        });
        if (sets.length === 3) {
            chips.push('<span class="f-chip f-all">All</span>');
        } else if (sets.length === 0) {
            chips.push('<span class="f-chip f-none">No sets</span>');
        } else {
            sets.forEach(function (key) {
                chips.push(SpeedCubing.chip(key, 'option-' + key, false));
            });
        }
        if (labels[settings.listType]) {
            chips.push(SpeedCubing.chip(labels[settings.listType], 'option-show-' + settings.listType, false));
        }
        if (settings.sort === 'slow') {
            chips.push(SpeedCubing.chip('Slowest', 'option-sort-default', true));
        }
        $('#filter-chips').html(chips.join(''));
        $('#filter-count').text(count + ' of ' + total);
        $('#filters-show').text('Show ' + count + (count === 1 ? ' algorithm' : ' algorithms'));
    },

    // open: true or false; without it the panel is switched
    toggleFilters: function(open) {
        $('body').toggleClass('f-filters', open);
    },

    faceCls: function(size, i) {
        if (size % 2 === 1 && (size * size - 1) / 2 === i) {
            return 'f-center';
        }
        if (i === 0 || i === size - 1 || i === size * size - size || i === size * size - 1) {
            return 'f-corner';
        }
        if (i < size - 1) {
            return 'f-top-edge';
        }
        if (i % size === 0) {
            return 'f-left-edge';
        }
        if (i % size === size - 1) {
            return 'f-right-edge';
        }
        if (i > size * size - size) {
            return 'f-bottom-edge';
        }
        return 'f-middle';
    },

    // random colors, not a state of a real cube; the same pieces are kept so the colors change with a transition
    scrambleFace: function() {
        var size = SpeedCubing.settings.faceSize,
            colors = SpeedCubing.faceColors,
            grid = $('#face-grid'),
            pieces = grid.children(),
            html = [],
            i;
        function color() {
            return colors[Math.floor(Math.random() * colors.length)];
        }
        if (pieces.length === size * size) {
            pieces.each(function () {
                this.style.background = color();
            });
            return;
        }
        for (i = 0; i < size * size; i++) {
            html.push('<div draggable="true" class="f-piece ' + SpeedCubing.faceCls(size, i) + '" style="background: ' + color() + '"></div>');
        }
        grid.attr('class', 'f-size-' + size).html(html.join(''));
    },

    // the page under the navbar; the timer and #algModal open over it
    // (the pages are #face-page, #report-page and #login-page: an element with the id of the route makes the browser scroll to it)
    showPage: function(page) {
        SpeedCubing.page = page;
        $('body').removeClass('f-page-algorithms f-page-face f-page-report f-page-login').addClass('f-page-' + page);
        $('#page-title').text(SpeedCubing.pages[page]);
        $('[data-page]').removeClass('active').filter('[data-page="' + page + '"]').addClass('active');
        SpeedCubing.toggleFilters(false);
        SpeedCubing.showCube();
        if (page === 'face') {
            // the same face when coming back from the timer or an algorithm
            if (!$('#face-grid').children().length) {
                SpeedCubing.scrambleFace();
            }
        } else if (page === 'report') {
            SpeedCubing.showReport();
        }
    },

    // the route of the page that is shown
    pageRoute: function() {
        return SpeedCubing.page === 'algorithms' ? '' : SpeedCubing.page;
    },

    save: function(config) {
        if(config.show) {
            $.extend(SpeedCubing.settings.show, config.show);
            delete config.show;
        }
        $.extend(SpeedCubing.settings, config);
        localStorage.setItem('app-settings', JSON.stringify(SpeedCubing.settings));
    },

    isKnown: function(id) {
        return SpeedCubing.settings.known.indexOf(id) !== -1;
    },

    formatTime: function(ms) {
        var total = Math.round(ms / 10),
            cs = total % 100,
            s = Math.floor(total / 100) % 60,
            m = Math.floor(total / 6000);
        return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s + '.' + (cs < 10 ? '0' : '') + cs;
    },

    // the time drawn with 7 segment digits, as inline SVG
    timeDigits: function(ms) {
        return SpeedCubing.formatTime(ms).split('').map(function (char) {
            if (char === '.') {
                return '<svg class="f-dot" viewBox="0 0 3 18"><circle class="f-on" cx="1.5" cy="17" r="1.2"/></svg>';
            }
            if (char === ':') {
                return '<svg class="f-dot" viewBox="0 0 3 18"><circle class="f-on" cx="1.5" cy="5.5" r="1.2"/><circle class="f-on" cx="1.5" cy="12.5" r="1.2"/></svg>';
            }
            var on = SpeedCubing.digits[char];
            return '<svg class="f-digit" viewBox="-1 0 12 18">' + $.map(SpeedCubing.segments, function (points, key) {
                return '<polygon' + (on.indexOf(key) === -1 ? '' : ' class="f-on"') + ' points="' + points + '"/>';
            }).join('') + '</svg>';
        }).join('');
    },

    // time = [average in ms, number of solves]
    timeText: function(time) {
        return SpeedCubing.formatTime(time[0]) + ' <span class="f-count">(' + time[1] + (time[1] === 1 ? ' solve)' : ' solves)') + '</span>';
    },

    nextTime: function(id, ms) {
        var time = SpeedCubing.settings.times[id] || [0, 0];
        return [Math.round((time[0] * time[1] + ms) / (time[1] + 1)), time[1] + 1];
    },

    addTime: function(id, ms) {
        var times = SpeedCubing.settings.times;
        times[id] = SpeedCubing.nextTime(id, ms);
        SpeedCubing.save({times: times});
    },

    resetTime: function(id) {
        var times = SpeedCubing.settings.times;
        delete times[id];
        SpeedCubing.save({times: times});
    },

    sortSlow: function(algorithms) {
        var times = SpeedCubing.settings.times;
        return algorithms.map(function (alg, index) {
            return {alg: alg, index: index, time: times[alg.name]};
        }).sort(function (a, b) {
            if (a.time && b.time) {
                return (b.time[0] - a.time[0]) || (a.index - b.index);
            }
            if (a.time || b.time) {
                return a.time ? -1 : 1;
            }
            return a.index - b.index;
        }).map(function (item) {
            return item.alg;
        });
    },

    // random moves, not a random state
    randomScramble: function(name) {
        var cube = SpeedCubing.cubes[name],
            turns = cube.turns || ['', '’', '2'],
            moves = [],
            used = [],
            last = -1,
            axis,
            move,
            i;
        if (name === 'Megaminx') {
            // Pochmann notation: 7 rows of R and D turns, each ended with a U turn
            while (moves.length < 7) {
                move = [];
                for (i = 0; i < 10; i++) {
                    move.push((i % 2 ? 'D' : 'R') + (Math.random() < 0.5 ? '++' : '--'));
                }
                move.push(Math.random() < 0.5 ? 'U' : 'U’');
                moves.push(move.join(' '));
            }
            return moves.join('<br>');
        }
        if (name === 'Square-1') {
            return SpeedCubing.squareScramble();
        }
        if (name === 'Clock') {
            // WCA notation: each pin or side with a number of hours, y2 turns the clock over
            return 'UR DR DL UL U R D L ALL y2 U R D L ALL'.split(' ').map(function (pin) {
                var hours = Math.floor(Math.random() * 12) - 5;
                return pin === 'y2' ? pin : pin + Math.abs(hours) + (hours < 0 ? '-' : '+');
            }).join(' ');
        }
        while (moves.length < cube.length) {
            axis = Math.floor(Math.random() * cube.moves.length);
            move = cube.moves[axis][Math.floor(Math.random() * cube.moves[axis].length)];
            // not the same move twice while the moves stay on the same axis
            if (axis !== last) {
                used = [];
            } else if (used.indexOf(move) !== -1) {
                continue;
            }
            used.push(move);
            last = axis;
            moves.push(move + turns[Math.floor(Math.random() * turns.length)]);
        }
        (cube.tips || []).forEach(function (tip) {
            var turn = Math.floor(Math.random() * 3);
            if (turn) {
                moves.push(tip + turns[turn - 1]);
            }
        });
        return moves.join(' ');
    },

    // Square-1, WCA notation: (x,y) turns the top and the bottom by x and y twelfths, / is the slice.
    // A layer is 12 places with the piece in each (a corner takes 2), counted from the front end of the
    // slice: the top to the left, the bottom to the right. The slice goes between places 11|0 and 5|6
    // and swaps places 6-11 of the top with 0-5 of the bottom. Only the turns that leave no piece
    // under the slice are used.
    squareScramble: function() {
        var top = [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7],
            bottom = [8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15],
            moves = [],
            options,
            move,
            part,
            x,
            y;
        function turn(layer, by) {
            return layer.map(function (piece, place) {
                return layer[(place - by + 12) % 12];
            });
        }
        function open(layer, by) {
            var turned = turn(layer, by);
            return turned[11] !== turned[0] && turned[5] !== turned[6];
        }
        while (moves.length < 12) {
            options = [];
            for (x = -5; x <= 6; x++) {
                for (y = -5; y <= 6; y++) {
                    if ((x || y) && open(top, x) && open(bottom, y)) {
                        options.push([x, y]);
                    }
                }
            }
            move = options[Math.floor(Math.random() * options.length)];
            top = turn(top, move[0]);
            bottom = turn(bottom, move[1]);
            part = top.splice(6, 6);
            top = top.concat(bottom.splice(0, 6));
            bottom = part.concat(bottom);
            moves.push('(' + move[0] + ',' + move[1] + ')/');
        }
        return moves.join(' ');
    },

    showAlgTime: function(id) {
        var time = SpeedCubing.settings.times[id];
        $('#algModal .alg-time').html(time ? [
            'Avg ', SpeedCubing.timeText(time),
            ' <button type="button" class="btn btn-sm btn-outline-danger" id="alg-time-reset">Reset time</button>'
        ].join('') : 'No time yet');
    },

    // all the algorithms, whatever the filters: the timed ones, then what is left to learn or to time
    showReport: function() {
        var times = SpeedCubing.settings.times,
            timed = [],
            learn = [],
            untimed = [],
            summary = [],
            hints = [],
            max,
            html;

        ['F2L', 'OLL', 'PLL'].forEach(function (key) {
            var algorithms = SpeedCubing.alg[key] || [],
                count = 0,
                known = 0,
                sum = 0;
            algorithms.forEach(function (alg) {
                if (times[alg.name]) {
                    count++;
                    sum += times[alg.name][0];
                    timed.push(alg);
                }
                if (!SpeedCubing.isKnown(alg.name)) {
                    learn.push(alg);
                } else {
                    known++;
                    if (!times[alg.name]) {
                        untimed.push(alg);
                    }
                }
            });
            summary.push([
                '<div class="f-progress">',
                    '<div class="f-set">', key, '</div>',
                    '<div class="f-bars">',
                        SpeedCubing.reportBar('f-known', known, algorithms.length, 'known'),
                        SpeedCubing.reportBar('f-timed', count, algorithms.length, 'timed'),
                    '</div>',
                    '<div class="f-avg">', count ? 'avg <strong>' + SpeedCubing.formatTime(sum / count) + '</strong>' : '', '</div>',
                '</div>'
            ].join(''));
        });

        timed = SpeedCubing.sortSlow(timed);
        if (learn.length) {
            hints.push('<span class="f-hint-learn" data-alg-id="' + learn[0].name + '">Learn next: <strong>' + learn[0].name + '</strong></span>');
        }
        if (timed.length) {
            hints.push('<span class="f-hint-train" data-alg-id="' + timed[0].name + '">Train <strong>' + timed[0].name + '</strong>, your slowest (' +
                SpeedCubing.formatTime(times[timed[0].name][0]) + ')</span>');
        } else if (untimed.length) {
            hints.push('<span class="f-hint-train" data-alg-id="' + untimed[0].name + '">Time <strong>' + untimed[0].name + '</strong>, known but no time yet</span>');
        }
        if (hints.length === 0) {
            hints.push('<span>All the algorithms are known</span>');
        }

        $('#report-train').prop('disabled', timed.length === 0);

        if (timed.length === 0) {
            html = [
                '<div class="empty-list">',
                    '<h3>No times yet</h3>',
                    '<p>Open an algorithm, press <strong>Timer</strong> and add the result to its average</p>',
                '</div>'
            ].join('');
        } else {
            max = times[timed[0].name][0];
            html = [
                '<table class="table table-sm table-hover">',
                    '<thead><tr><th></th><th>Name</th><th>Avg</th><th>Solves</th><th></th></tr></thead>',
                    '<tbody>',
                    timed.map(function (alg) {
                        var time = times[alg.name];
                        return [
                            '<tr data-alg-id="', alg.name, '">',
                                '<td><img src="', alg.s, '"></td>',
                                '<td>', alg.name, SpeedCubing.isKnown(alg.name) ? '' : '<div class="f-learn">to learn</div>', '</td>',
                                '<td><strong>', SpeedCubing.formatTime(time[0]), '</strong></td>',
                                '<td>', time[1], '</td>',
                                '<td class="f-bar-cell"><div class="f-bar" style="width: ', Math.round(time[0] * 100 / max), '%"></div></td>',
                            '</tr>'
                        ].join('');
                    }).join(''),
                    '</tbody>',
                '</table>'
            ].join('');
        }

        html += SpeedCubing.reportList('To learn', 'f-list-learn', learn, true) +
            SpeedCubing.reportList('Known, no time yet', 'f-list-untimed', untimed, false);

        $('#report-body').html('<div class="f-summary">' + summary.join('') +
            '<div class="f-hints">' + hints.join('') + '</div></div>' + html);
    },

    // a progress bar of the report: count of total
    reportBar: function(cls, count, total, text) {
        return [
            '<div class="f-bar-row">',
                '<div class="f-track"><div class="f-fill ', cls, '" style="width: ', total ? Math.round(count * 100 / total) : 0, '%"></div></div>',
                '<span>', count, ' / ', total, ' ', text, '</span>',
            '</div>'
        ].join('');
    },

    // a grid of small images in the report; nothing when the list is empty
    reportList: function(title, cls, algorithms, showTime) {
        var times = SpeedCubing.settings.times;
        if (algorithms.length === 0) {
            return '';
        }
        return [
            '<h6 class="f-list-title">', title, ' (', algorithms.length, ')</h6>',
            '<ul class="f-list ', cls, '">',
            algorithms.map(function (alg) {
                return [
                    '<li data-alg-id="', alg.name, '">',
                        '<img src="', alg.s, '">',
                        '<div class="f-name">', alg.name, '</div>',
                        showTime ? '<div class="f-time">' + (times[alg.name] ? SpeedCubing.formatTime(times[alg.name][0]) : '∞') + '</div>' : '',
                    '</li>'
                ].join('');
            }).join(''),
            '</ul>'
        ].join('');
    },

    // a popup instead of the browser confirm; onOk is called only when the user agrees
    confirm: function(message, ok, onOk) {
        SpeedCubing.prompt(message, [{value: 'yes', text: ok, cls: 'btn-danger'}], onOk);
    },

    // a popup with a button for each choice ({value, text, cls}) and "Cancel";
    // onPick gets the value of the pressed one, a cancel calls nothing;
    // choices: optional buttons on a row of their own, over the others
    prompt: function(message, buttons, onPick, choices) {
        function html(button) {
            return '<button type="button" class="btn ' + button.cls + '" value="' + button.value + '">' + button.text + '</button>';
        }
        var el = $([
            '<div id="prompt">',
                '<div id="prompt-box">',
                    '<div class="f-message">', message, '</div>',
                    choices ? '<div class="f-choices">' + choices.map(html).join('') + '</div>' : '',
                    '<div class="f-actions">',
                        '<button type="button" class="btn btn-outline-secondary" value="">Cancel</button>',
                        buttons.map(html).join(''),
                    '</div>',
                '</div>',
            '</div>'
        ].join(''));
        $('#prompt').remove();
        el.on('click', function (event) {
            var button = $(event.target).closest('button');
            // a click outside the box is a cancel
            if (button.length || event.target === el[0]) {
                el.remove();
                if (button.val()) {
                    onPick(button.val());
                }
            }
        });
        $('body').append(el);
        el.find('button[value=""]').focus();
    },

    setTimerState: function(state) {
        SpeedCubing.timer.state = state;
        $('#timer').removeClass('f-idle f-holding f-ready f-running f-stopped').addClass('f-' + state);
        $('#timer-hint').text(SpeedCubing.timer.editing ? 'Tap a time to change it' : SpeedCubing.timerHints[state]);
    },

    // while editing a tap on a solve changes or deletes it and the timer does not start
    setTimerEditing: function(on) {
        SpeedCubing.timer.editing = on;
        $('#timer').toggleClass('f-editing', on);
        $('#timer-edit').toggleClass('active', on);
        SpeedCubing.setTimerState(SpeedCubing.timer.state);
    },

    showTimerInfo: function() {
        var id = SpeedCubing.timer.id,
            cube = SpeedCubing.settings.cube,
            algorithm,
            time,
            html;
        if (id) {
            algorithm = SpeedCubing.get(id);
            time = SpeedCubing.settings.times[id];
            html = [
                '<img src="', algorithm.s, '">',
                '<div class="f-formula">', algorithm.f, '</div>',
                '<div class="scramble">', SpeedCubing.getScramble(algorithm), '</div>',
                '<div class="alg-time">', time ? 'Avg ' + SpeedCubing.timeText(time) : 'No time yet', '</div>'
            ].join('');
        } else {
            html = '<div class="scramble' + (SpeedCubing.cubes[cube].long ? ' f-long' : '') + '">' + SpeedCubing.randomScramble(cube) + '</div>';
        }
        $('#timer-title').text(id ? 'Timer ' + id : 'Timer');
        $('#timer').toggleClass('f-timed', !!(id && time));
        $('#timer-info').html(html);
    },

    // the solves of the cube selected in the simple timer
    getSession: function() {
        return SpeedCubing.settings.sessions[SpeedCubing.settings.cube] || [];
    },

    // a solve is its ms, or [ms, '+2'] or [ms, 'DNF'] with a penalty: the ms that count, null for a DNF
    solveTime: function(solve) {
        if (typeof solve === 'number') {
            return solve;
        }
        return solve[1] === 'DNF' ? null : solve[0] + 2000;
    },

    solveText: function(solve) {
        var ms = SpeedCubing.solveTime(solve);
        return ms === null ? 'DNF' : SpeedCubing.formatTime(ms) + (ms === solve ? '' : '+');
    },

    // penalty: '', '+2' or 'DNF'
    setPenalty: function(index, penalty) {
        var session = SpeedCubing.getSession(),
            ms = typeof session[index] === 'number' ? session[index] : session[index][0];
        session[index] = penalty ? [ms, penalty] : ms;
        SpeedCubing.save({sessions: SpeedCubing.settings.sessions});
        SpeedCubing.showSession(true);
    },

    // keepScroll: after a change the list stays where it was
    showSession: function(keepScroll) {
        var session = SpeedCubing.getSession(),
            count = session.length,
            list = $('#timer-session-list'),
            top = keepScroll ? list.scrollTop() : 100000,
            sum = 0,
            dnf = 0,
            rows = [],
            avg = '',
            i;
        session.forEach(function (solve) {
            var ms = SpeedCubing.solveTime(solve);
            if (ms === null) {
                dnf++;
            } else {
                sum += ms;
            }
        });
        if (count) {
            // a DNF is counted, but it is not in the average
            avg = 'Avg ' + (count > dnf ? SpeedCubing.formatTime(sum / (count - dnf)) : 'DNF') +
                ' <span class="f-count">(' + count + (count === 1 ? ' solve' : ' solves') + (dnf ? ', ' + dnf + ' DNF' : '') + ')</span>';
        }
        $('#timer').toggleClass('f-session', !SpeedCubing.timer.id && count > 0);
        $('#timer-session-avg').html(avg);
        // 5 solves on a row, as a round of a competition; in order, scrolled to the newest
        for (i = 0; i < count; i += 5) {
            rows.push('<li><span class="f-nr">' + (i / 5 + 1) + '.</span>' + session.slice(i, i + 5).map(function (solve, index) {
                return '<span class="f-ms' + (typeof solve === 'number' ? '' : ' f-penalty') + '" data-index="' + (i + index) + '">' + SpeedCubing.solveText(solve) + '</span>';
            }).join('') + '</li>');
        }
        list.html(rows.join('')).scrollTop(top);
    },

    removeSolve: function(index) {
        var sessions = SpeedCubing.settings.sessions,
            cube = SpeedCubing.settings.cube,
            session = SpeedCubing.getSession().slice();
        session.splice(index, 1);
        if (session.length) {
            sessions[cube] = session;
        } else {
            delete sessions[cube];
            SpeedCubing.setTimerEditing(false);
        }
        SpeedCubing.save({sessions: sessions});
        SpeedCubing.showSession(true);
    },

    resetSession: function() {
        var timer = SpeedCubing.timer,
            sessions = SpeedCubing.settings.sessions;
        delete sessions[SpeedCubing.settings.cube];
        SpeedCubing.save({sessions: sessions});
        timer.ms = 0;
        $('#timer-time').html(SpeedCubing.timeDigits(0));
        SpeedCubing.showSession();
        SpeedCubing.showTimerInfo();
        SpeedCubing.setTimerState('idle');
        SpeedCubing.setTimerEditing(false);
    },

    // keeps the screen on while the timer is open, where the browser can do it
    lockScreen: function() {
        var timer = SpeedCubing.timer;
        if (!navigator.wakeLock || timer.wakeLock) {
            return;
        }
        timer.wakeLock = true; // requested
        navigator.wakeLock.request('screen').then(function (lock) {
            if (!$('body').hasClass('f-timer')) {
                lock.release();
                timer.wakeLock = null;
                return;
            }
            timer.wakeLock = lock;
            // the browser releases it when the page is hidden
            lock.addEventListener('release', function () {
                if (timer.wakeLock === lock) {
                    timer.wakeLock = null;
                }
            });
        }, function () {
            timer.wakeLock = null;
        });
    },

    unlockScreen: function() {
        var timer = SpeedCubing.timer;
        if (timer.wakeLock && timer.wakeLock.release) {
            timer.wakeLock.release();
            timer.wakeLock = null;
        }
    },

    // without id it is a simple timer: random scramble, the solves are kept until a reset
    openTimer: function(id) {
        var timer = SpeedCubing.timer;
        timer.id = id || null;
        timer.ms = 0;
        SpeedCubing.showSession();
        SpeedCubing.lockScreen();
        $('#timer').toggleClass('f-alg', !!id);
        $('#timer-time').html(SpeedCubing.timeDigits(0));
        SpeedCubing.showTimerInfo();
        SpeedCubing.setTimerState('idle');
        SpeedCubing.setTimerEditing(false);
        $('body').addClass('f-timer');
        SpeedCubing.showCube();
        // the navbar and, on phones, #tabs stay around the timer
        $('#page-title').text('Timer');
        $('[data-page]').removeClass('active');
        $('.f-open-timer').addClass('active');
        SpeedCubing.setRoute(id ? 'timer/' + id : 'timer');
    },

    hideTimer: function() {
        var timer = SpeedCubing.timer;
        clearTimeout(timer.hold);
        clearInterval(timer.tick);
        SpeedCubing.setTimerEditing(false);
        $('body').removeClass('f-timer');
        SpeedCubing.showCube();
        $('.f-open-timer').removeClass('active');
        $('#page-title').text(SpeedCubing.pages[SpeedCubing.page]);
        $('[data-page="' + SpeedCubing.page + '"]').addClass('active');
        SpeedCubing.unlockScreen();
        SpeedCubing.showAlgo();
        if (SpeedCubing.page === 'report') {
            SpeedCubing.showReport();
        }
    },

    // back to the page the timer was opened from
    closeTimer: function() {
        SpeedCubing.hideTimer();
        SpeedCubing.setRoute(SpeedCubing.pageRoute());
    },

    // fills #algModal
    showAlg: function(id) {
        var modal = $('#algModal'),
            algorithm = SpeedCubing.get(id),
            scramble = SpeedCubing.getScramble(algorithm);

        modal.data('alg-id', id);
        modal.find('.modal-title').html('<strong>' + id + '</strong>; ');
            // 'Scramble: <span class="scramble">' + scramble + '</span>');
        modal.find('.modal-body').html(
            '<img src="' + algorithm.s + '">' +
            algorithm.f +
            '<div class="scramble">' + scramble + '</div>' +
            '<div class="alg-time"></div>'
        );
        SpeedCubing.showAlgTime(id);
        $('#is-known').prop('checked', SpeedCubing.isKnown(id));
        $('#use-in-filter').prop('checked', SpeedCubing.settings.favorites.indexOf(id) !== -1);
    },

    // the route is the hash of the URL: '<id>' an open algorithm, 'timer' or 'timer/<id>' the timer, 'face', 'report' and 'login' the pages
    getRoute: function() {
        return decodeURIComponent(location.hash.replace(/^#/, ''));
    },

    setRoute: function(route) {
        if (route === SpeedCubing.getRoute()) {
            return;
        }
        if (route) {
            location.hash = route;
        } else if (history.pushState) {
            // no '#' left in the URL
            history.pushState(null, '', location.pathname + location.search);
        } else {
            location.hash = '';
        }
    },

    // brings the page to the route, after a load or a change of the hash (Back)
    route: function() {
        var route = SpeedCubing.getRoute(),
            parts = route.split('/'),
            open = $('body').hasClass('f-timer'),
            modal = $('#algModal'),
            id;
        if (!SpeedCubing.algKeys) {
            return;
        }
        if (route === '' || (route !== 'algorithms' && SpeedCubing.pages[route])) {
            if (open) {
                SpeedCubing.hideTimer();
            }
            modal.modal('hide');
            SpeedCubing.showPage(route || 'algorithms');
        } else if (parts[0] === 'timer') {
            id = SpeedCubing.get(parts[1]) ? parts[1] : null;
            modal.modal('hide');
            if (!open || SpeedCubing.timer.id !== id) {
                SpeedCubing.openTimer(id);
            }
        } else if (SpeedCubing.get(route)) {
            if (open) {
                SpeedCubing.hideTimer();
            }
            if (!modal.hasClass('show') || modal.data('alg-id') !== route) {
                SpeedCubing.showAlg(route);
                modal.modal('show');
            }
        } else {
            if (open) {
                SpeedCubing.hideTimer();
            }
            modal.modal('hide');
        }
    },

    timerPress: function() {
        var timer = SpeedCubing.timer;
        if (timer.state === 'running') {
            timer.ms = Date.now() - timer.start;
            clearInterval(timer.tick);
            $('#timer-time').html(SpeedCubing.timeDigits(timer.ms));
            if (timer.id) {
                $('#timer-avg').html('New average: ' + SpeedCubing.timeText(SpeedCubing.nextTime(timer.id, timer.ms)));
            } else {
                SpeedCubing.settings.sessions[SpeedCubing.settings.cube] = SpeedCubing.getSession().concat(timer.ms);
                SpeedCubing.save({sessions: SpeedCubing.settings.sessions});
                SpeedCubing.showSession();
                SpeedCubing.showTimerInfo();
            }
            SpeedCubing.setTimerState('stopped');
        } else if (timer.state === 'idle' || timer.state === 'stopped') {
            timer.back = timer.state;
            SpeedCubing.setTimerState('holding');
            timer.hold = setTimeout(function () {
                SpeedCubing.setTimerState('ready');
            }, 300);
        }
    },

    timerRelease: function() {
        var timer = SpeedCubing.timer;
        if (timer.state === 'holding') {
            clearTimeout(timer.hold);
            SpeedCubing.setTimerState(timer.back);
        } else if (timer.state === 'ready') {
            timer.start = Date.now();
            $('#timer-time').html(SpeedCubing.timeDigits(0));
            timer.tick = setInterval(function () {
                $('#timer-time').html(SpeedCubing.timeDigits(Date.now() - timer.start));
            }, 30);
            SpeedCubing.setTimerState('running');
        }
    },

    // buttons keep their click, the header does nothing, and the list of solves can be scrolled when the
    // time is not running (while it runs #timer-cover is over all of them, so any tap is a stop);
    // nothing starts the timer while the solves are edited or #cube-menu is open
    timerSkip: function(event) {
        var target = $(event.target);
        return SpeedCubing.timer.editing || $('body').hasClass('f-cubes') || target.closest('button, #timer-header').length > 0 ||
            (SpeedCubing.timer.state !== 'running' && target.closest('#timer-session-list').length > 0);
    },

    timerCancel: function() {
        var timer = SpeedCubing.timer;
        if (timer.state === 'holding' || timer.state === 'ready') {
            clearTimeout(timer.hold);
            SpeedCubing.setTimerState(timer.back);
        }
    },

    showAlgo: function () {
        var show, algorithms = [];

        $.each(SpeedCubing.settings.show, function(key, visible) {
            if (visible) {
                algorithms = algorithms.concat(SpeedCubing.alg[key]);
            }
        });

        var favorites = SpeedCubing.settings.favorites;
        var times = SpeedCubing.settings.times;
        var listType = SpeedCubing.settings.listType;
        // TODO find why?
        var skipAlgs = [28, 55, 57];

        if (listType === 'favorites') {
            show = algorithms.filter(function (alg) {
                return favorites.indexOf(alg.name) !== -1;
            });
        } else if (listType === 'known' || listType === 'learn') {
            show = algorithms.filter(function (alg) {
                return SpeedCubing.isKnown(alg.name) === (listType === 'known');
            });
        } else {
            show = algorithms;
        }

        if (SpeedCubing.settings.sort === 'slow') {
            show = SpeedCubing.sortSlow(show);
        }

        var elements = show.map(function (alg) {
            var formula = $('<span>' + alg.f + '</span>').text();
            var marks = (favorites.indexOf(alg.name) === -1 ? '' : '<span class="f-fav">★</span>') +
                (SpeedCubing.isKnown(alg.name) ? '<span class="f-ok">✓</span>' : '');

            return [
                '<li class="algorithm', skipAlgs.indexOf(alg.i) === -1 ? '' : ' f-skip',
                    SpeedCubing.isKnown(alg.name) ? ' f-known' : '', '"',
                    ' data-alg-id="', alg.name, '"',
                    ' data-alg-key="', alg.i, '"',
                    ' data-toggle="modal"',
                    ' data-target="#algModal" title="', alg.name, ' - ', formula, '">',
                    '<img src="', alg.s, '">',
                    '<div class="f-text">', alg.f, '</div>',
                    marks ? '<div class="f-marks">' + marks + '</div>' : '',
                    times[alg.name] ?
                        '<div class="f-time">' + SpeedCubing.formatTime(times[alg.name][0]) + '</div>' :
                        '<div class="f-time f-none" title="No time yet">∞</div>',
                '</li>'
            ].join('');
        });

        if (elements.length === 0) {
            elements.push(SpeedCubing.emptyList(algorithms.length === 0 ? 'none' : listType));
        }
        var $algorithms = $('#algorithms');
        $algorithms.html('');
        $algorithms.append(elements.join(''));
        SpeedCubing.showFilters(show.length);
    },

    emptyList: function(listType) {
        var texts = {
            none: [
                'No algorithms selected',
                'Select <strong>F2L</strong>, <strong>OLL</strong> or <strong>PLL</strong>'
            ],
            favorites: [
                'You don\'t have any <strong>Favorite</strong> algorithms',
                'To add a new one turn off this filter, open an algorithm and check <strong>Favorite</strong>'
            ],
            known: [
                'You don\'t have any <strong>Known</strong> algorithms',
                'To add a new one turn off this filter, open an algorithm and check <strong>Known</strong>'
            ],
            learn: [
                'Nothing left to learn',
                'All these algorithms are checked as <strong>Known</strong>'
            ]
        }[listType];
        return [
            '<div class="empty-list">',
                '<h3>', texts[0], '</h3>',
                '<p>', texts[1], '</p>',
            '</div>'
        ].join('');
    },

    load: function () {
        $.ajax({
            url: 'algorithms/all.json',
            success: function (algorithms) {
                var algKeys = {};
                algorithms.F2L.forEach(function (el) {
                    el.name = "F2L-" + el.i;
                    algKeys[el.name] = el;
                });
                algorithms.OLL.forEach(function (el) {
                    el.name = "OLL-" + el.i;
                    algKeys[el.name] = el;
                });
                algorithms.PLL.forEach(function (el) {
                    el.name = "PLL-" + el.i;
                    algKeys[el.name] = el;
                });
                SpeedCubing.alg = algorithms;
                SpeedCubing.algKeys = algKeys;
                SpeedCubing.showAlgo();
                SpeedCubing.showPage(SpeedCubing.page);
                SpeedCubing.route();
            }
        });
    }
};

SpeedCubing.init();
SpeedCubing.load();

$('#algModal').on('show.bs.modal', function (event) {
    // opened from a tile; SpeedCubing.route fills it before the show
    var id = $(event.relatedTarget).data('alg-id');
    if (id) {
        SpeedCubing.showAlg(id);
    }
});
$('#algModal').on('shown.bs.modal', function () {
    SpeedCubing.setRoute($(this).data('alg-id'));
});
$('#algModal').on('hidden.bs.modal', function () {
    // not when the timer was opened from it
    if (SpeedCubing.getRoute() === $(this).data('alg-id')) {
        SpeedCubing.setRoute(SpeedCubing.pageRoute());
    }
    // Known may have changed
    if (SpeedCubing.page === 'report') {
        SpeedCubing.showReport();
    }
});
$(window).on('hashchange', function () {
    SpeedCubing.route();
});

$('#option-icons').change(function () {
    //console.debug('icons: ', true);
    SpeedCubing.save({icons: true});
    $('body').addClass("f-icons");
});
$('#option-text').change(function () {
    //console.debug('text: ', true);
    SpeedCubing.save({icons: false});
    $('body').removeClass("f-icons");
});

$('#option-F2L').change(function () {
    // SpeedCubing.show.F2L = $(this).is(":checked");
    SpeedCubing.save({
        show: {
            F2L: $(this).is(":checked")
        }
    });
    SpeedCubing.showAlgo();
});
$('#option-OLL').change(function () {
    // SpeedCubing.show.OLL = $(this).is(":checked");
    SpeedCubing.save({
        show: {
            OLL: $(this).is(":checked")
        }
    });
    SpeedCubing.showAlgo();
});
$('#option-PLL').change(function () {
    SpeedCubing.save({
        show: {
            PLL: $(this).is(":checked")
        }
    });
    SpeedCubing.showAlgo();
});

// one filter at a time; no filter checked means listType 'all'
$('#option-show-favorites, #option-show-known, #option-show-learn').change(function () {
    var input = $(this),
        checked = input.is(":checked");
    if (checked) {
        $('#filters input[name="option-show"]').not(input).prop('checked', false);
    }
    SpeedCubing.save({listType: checked ? this.id.replace('option-show-', '') : 'all'});
    SpeedCubing.showAlgo();
});

$('#option-sort-default').change(function () {
    SpeedCubing.save({sort: 'default'});
    SpeedCubing.showAlgo();
});
$('#option-sort-slow').change(function () {
    SpeedCubing.save({sort: 'slow'});
    SpeedCubing.showAlgo();
});

$('#is-known').change(function () {
    var id = $('#algModal').data('alg-id'),
        known = SpeedCubing.settings.known.filter(function(key){
            return key !== id;
        });
    if ($(this).prop("checked")) {
        known.push(id);
    }
    SpeedCubing.save({
        known: known
    });
    SpeedCubing.showAlgo();
});

$('#algModal').on('click', '#alg-time-reset', function () {
    var id = $('#algModal').data('alg-id');
    SpeedCubing.confirm('Reset the time for <strong>' + id + '</strong>?', 'Reset', function () {
        SpeedCubing.resetTime(id);
        SpeedCubing.showAlgTime(id);
        SpeedCubing.showAlgo();
    });
});

$('#alg-timer').click(function () {
    $('#algModal').modal('hide');
    SpeedCubing.openTimer($('#algModal').data('alg-id'));
});

$('.f-open-timer').click(function () {
    $(this).blur();
    SpeedCubing.openTimer();
});

$('[data-page]').click(function () {
    var page = $(this).blur().data('page');
    // from the timer; the route of "Algorithms" gives no hashchange to close it
    if ($('body').hasClass('f-timer')) {
        SpeedCubing.hideTimer();
    }
    SpeedCubing.showPage(page);
    SpeedCubing.setRoute(SpeedCubing.pageRoute());
    window.scrollTo(0, 0);
});
$('#face-scramble').click(function () {
    $(this).blur();
    SpeedCubing.scrambleFace();
});
// drag a piece over another one to copy its color
$('#face-grid').on('dragstart', '.f-piece', function (event) {
    var data = event.originalEvent.dataTransfer;
    data.effectAllowed = 'copy';
    data.setData('text', this.style.background);
}).on('dragover', '.f-piece', function (event) {
    event.preventDefault();
}).on('dragenter', '.f-piece', function () {
    $(this).addClass('f-drop');
}).on('dragleave', '.f-piece', function () {
    $(this).removeClass('f-drop');
}).on('drop', '.f-piece', function (event) {
    event.preventDefault();
    this.style.background = event.originalEvent.dataTransfer.getData('text');
    $(this).removeClass('f-drop');
});

$('#report-page').on('click', 'tr[data-alg-id], .f-list-untimed li, .f-hint-train', function () {
    SpeedCubing.openTimer($(this).data('alg-id'));
});
$('#report-page').on('click', '.f-list-learn li, .f-hint-learn', function () {
    SpeedCubing.showAlg($(this).data('alg-id'));
    $('#algModal').modal('show');
});
$('#report-train').click(function () {
    $('#report-page tr[data-alg-id]').first().click();
});

// the x of a chip turns its filter off, anything else in the bar opens or closes the filters
$('#filter-bar').on('click', function (event) {
    var x = $(event.target).closest('.f-chip-x');
    if (x.length) {
        // the chips are drawn again, so the click must not get to the "tap outside" below
        event.stopPropagation();
        $('#' + x.data('option')).prop('checked', x.data('checked')).change();
    } else {
        SpeedCubing.toggleFilters();
    }
});
$('.f-open-filters').click(function () {
    $(this).blur();
    SpeedCubing.toggleFilters();
});
$('#filters-close, #filters-show').click(function () {
    SpeedCubing.toggleFilters(false);
});
$('#filters-all').click(function () {
    SpeedCubing.save({show: {F2L: true, OLL: true, PLL: true}});
    SpeedCubing.showOptions();
    SpeedCubing.showAlgo();
});
$('#filters-clear').click(function () {
    SpeedCubing.save({show: {F2L: true, OLL: true, PLL: true}, listType: 'all', sort: 'default'});
    SpeedCubing.showOptions();
    SpeedCubing.showAlgo();
});
// close the filters and #cube-menu on a tap outside them
$(document).on('click', function (event) {
    if ($('body').hasClass('f-cubes') && !$(event.target).closest('#cube').length) {
        SpeedCubing.toggleCube(false);
    }
    if ($('body').hasClass('f-filters') && !$(event.target).closest('#filters, #filter-bar, .f-open-filters').length) {
        SpeedCubing.toggleFilters(false);
    }
});

$('#timer').on('touchstart mousedown', function (event) {
    if (SpeedCubing.timerSkip(event)) {
        return;
    }
    event.preventDefault();
    SpeedCubing.timerPress();
});
$('#timer').on('touchend mouseup', function (event) {
    if (SpeedCubing.timerSkip(event)) {
        return;
    }
    event.preventDefault();
    SpeedCubing.timerRelease();
});
$('#timer').on('touchcancel', function () {
    SpeedCubing.timerCancel();
});

$(document).on('keydown', function (event) {
    // the popup takes the keys: Esc is a cancel, Space and Enter press the focused button
    if ($('#prompt').length) {
        if (event.which === 27) {
            $('#prompt').remove();
        }
        return;
    }
    if (event.which === 27 && $('body').hasClass('f-filters')) {
        SpeedCubing.toggleFilters(false);
        return;
    }
    // the open panel takes the keys of the timer
    if ($('body').hasClass('f-cubes')) {
        if (event.which === 27) {
            SpeedCubing.toggleCube(false);
        }
        return;
    }
    if (!$('body').hasClass('f-timer')) {
        return;
    }
    if (SpeedCubing.timer.editing) {
        if (event.which === 27) {
            SpeedCubing.setTimerEditing(false);
        }
        return;
    }
    if (event.which === 27) {
        SpeedCubing.closeTimer();
    } else if (event.which === 32 || SpeedCubing.timer.state === 'running') {
        event.preventDefault();
        SpeedCubing.timerPress();
    }
});
$(document).on('keyup', function (event) {
    if ($('body').hasClass('f-timer') && event.which === 32 && !$('#prompt').length && !SpeedCubing.timer.editing) {
        event.preventDefault();
        SpeedCubing.timerRelease();
    }
});

$('#timer-edit').click(function () {
    $(this).blur();
    SpeedCubing.setTimerEditing(!SpeedCubing.timer.editing);
});
$('#timer-session-list').on('click', '.f-ms', function () {
    var index = $(this).data('index'),
        solve = SpeedCubing.getSession()[index],
        penalty = typeof solve === 'number' ? 'OK' : solve[1];
    if (SpeedCubing.timer.editing) {
        // OK is no penalty; the one the solve has is marked with a dot
        SpeedCubing.prompt('Solve ' + (index + 1) + ': <strong>' + SpeedCubing.solveText(solve) + '</strong>', [{value: 'delete', text: 'Delete', cls: 'btn-danger'}], function (value) {
            if (value === 'delete') {
                SpeedCubing.removeSolve(index);
            } else {
                SpeedCubing.setPenalty(index, value === 'OK' ? '' : value);
            }
        }, ['OK', '+2', 'DNF'].map(function (value) {
            return {value: value, text: value, cls: 'btn-outline-primary' + (value === penalty ? ' f-on' : '')};
        }));
    }
});
$('#timer-add').click(function () {
    var timer = SpeedCubing.timer;
    $(this).blur();
    SpeedCubing.addTime(timer.id, timer.ms);
    SpeedCubing.showTimerInfo();
    SpeedCubing.setTimerState('idle');
});
$('#timer-reset').click(function () {
    var timer = SpeedCubing.timer;
    $(this).blur();
    SpeedCubing.confirm('Reset the time for <strong>' + timer.id + '</strong>?', 'Reset', function () {
        SpeedCubing.resetTime(timer.id);
        timer.ms = 0;
        $('#timer-time').html(SpeedCubing.timeDigits(0));
        SpeedCubing.showTimerInfo();
        SpeedCubing.setTimerState('idle');
    });
});
$('#timer-session-new').click(function () {
    $(this).blur();
    SpeedCubing.confirm('Reset the times of the <strong>' + SpeedCubing.settings.cube + '</strong> timer?', 'Reset', SpeedCubing.resetSession);
});
$('#cube-bar').click(function () {
    // blur: Space must start the timer, not press the button again
    $('#cube-toggle').blur();
    SpeedCubing.toggleCube();
});
$('#cube-close').click(function () {
    SpeedCubing.toggleCube(false);
});
// click, not change: the checked option closes the panel too
$('#cube-options').on('click', 'input', function () {
    SpeedCubing.setCube(this.value);
});
// the browser drops the wake lock when the page is hidden
$(document).on('visibilitychange', function () {
    if (document.visibilityState === 'visible' && $('body').hasClass('f-timer')) {
        SpeedCubing.lockScreen();
    }
});
$('#timer-discard').click(function () {
    $(this).blur();
    SpeedCubing.setTimerState('idle');
});

$('#use-in-filter').change(function () {
    var checkbox = $(this),
        id = $('#algModal').data('alg-id'),
        checked = checkbox.prop("checked");
    //console.debug('use-in-filter', id, checked);
    if (checked) {
        SpeedCubing.settings.favorites.push(id);
    } else {
        SpeedCubing.settings.favorites = SpeedCubing.settings.favorites.filter(function(key){
            return key !== id;
        });
    }
    SpeedCubing.save({
        favorites: SpeedCubing.settings.favorites
    });

    SpeedCubing.showAlgo();
});

// TODO show/hide sub-title
// $('#option-sub-title').change(function() {
//     $('body').addClass( "f-show-subtitle" );
// });
// $('#option-sub-title').change(function() {
//     $('body').removeClass( "f-show-subtitle" );
// });

// TODO allow users to specify their own sub-algorithm to highlight
