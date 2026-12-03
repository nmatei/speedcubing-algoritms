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
        session: [] // solves (ms) of the simple timer, kept until a reset
    },
    alg: {},
    timer: {
        id: null, // algorithm name, null for the simple timer
        state: 'idle', // idle | holding | ready | running | stopped
        back: 'idle',
        start: 0,
        ms: 0,
        hold: null,
        tick: null,
        wakeLock: null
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
        if(SpeedCubing.settings.icons) {
            $('body').addClass('f-icons');
            $("#option-icons").parent('.btn').button("toggle");
        } else {
            $("#option-text").parent('.btn').button("toggle");
        }

        $("#option-show-" + SpeedCubing.settings.listType).parent('.btn').button("toggle");
        $("#option-sort-" + SpeedCubing.settings.sort).parent('.btn').button("toggle");

        $.each(SpeedCubing.settings.show, function(key, visible) {
            if (visible) {
                $("#option-" + key).parent('.btn').button("toggle");
            }
        });

        // migrate old settings
        var filters = SpeedCubing.settings.filters;
        if (filters) {
            delete SpeedCubing.settings.filters;
            delete SpeedCubing.settings.filtered;
            SpeedCubing.save({
                favorites: filters
            });
        }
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

    randomScramble: function() {
        var faces = ['U', 'D', 'L', 'R', 'F', 'B'],
            turns = ['', '’', '2'],
            moves = [],
            last = -1,
            beforeLast = -1,
            face;
        while (moves.length < 20) {
            face = Math.floor(Math.random() * 6);
            // not the same face twice, and not 3 moves in a row on the same axis
            if (face === last || (face === beforeLast && Math.floor(face / 2) === Math.floor(last / 2))) {
                continue;
            }
            moves.push(faces[face] + turns[Math.floor(Math.random() * 3)]);
            beforeLast = last;
            last = face;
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

    showReport: function() {
        var times = SpeedCubing.settings.times,
            timed = [],
            summary = [],
            max,
            html;

        ['F2L', 'OLL', 'PLL'].forEach(function (key) {
            var algorithms = SpeedCubing.alg[key] || [],
                count = 0,
                sum = 0;
            algorithms.forEach(function (alg) {
                if (times[alg.name]) {
                    count++;
                    sum += times[alg.name][0];
                    timed.push(alg);
                }
            });
            summary.push([
                '<span class="badge badge-secondary">',
                    key, ': ', count, ' / ', algorithms.length, ' timed',
                    count ? ', avg ' + SpeedCubing.formatTime(sum / count) : '',
                '</span>'
            ].join(''));
        });

        $('#report-train').prop('disabled', timed.length === 0);

        if (timed.length === 0) {
            html = [
                '<div class="empty-list">',
                    '<h3>No times yet</h3>',
                    '<p>Open an algorithm, press <strong>Timer</strong> and add the result to its average</p>',
                '</div>'
            ].join('');
        } else {
            timed = SpeedCubing.sortSlow(timed);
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
                                '<td>', alg.name, '</td>',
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

        $('#reportModal .modal-body').html('<div class="f-summary">' + summary.join(' ') + '</div>' + html);
    },

    // a popup instead of the browser confirm; onOk is called only when the user agrees
    confirm: function(message, ok, onOk) {
        var el = $([
            '<div id="prompt">',
                '<div id="prompt-box">',
                    '<div class="f-message">', message, '</div>',
                    '<div class="f-actions">',
                        '<button type="button" class="btn btn-outline-secondary" value="no">Cancel</button>',
                        '<button type="button" class="btn btn-danger" value="yes">', ok, '</button>',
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
                if (button.val() === 'yes') {
                    onOk();
                }
            }
        });
        $('body').append(el);
        el.find('button[value="no"]').focus();
    },

    setTimerState: function(state) {
        SpeedCubing.timer.state = state;
        $('#timer').removeClass('f-idle f-holding f-ready f-running f-stopped').addClass('f-' + state);
        $('#timer-hint').text(SpeedCubing.timerHints[state]);
    },

    showTimerInfo: function() {
        var id = SpeedCubing.timer.id,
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
            html = '<div class="scramble">' + SpeedCubing.randomScramble() + '</div>';
        }
        $('#timer-title').text(id ? 'Timer ' + id : 'Timer');
        $('#timer').toggleClass('f-timed', !!(id && time));
        $('#timer-info').html(html);
    },

    showSession: function() {
        var session = SpeedCubing.settings.session,
            count = session.length,
            sum = 0;
        session.forEach(function (ms) {
            sum += ms;
        });
        $('#timer').toggleClass('f-session', !SpeedCubing.timer.id && count > 0);
        $('#timer-session-avg').html(count ? 'Avg ' + SpeedCubing.timeText([sum / count, count]) : '');
        // in order, scrolled to the newest
        $('#timer-session-list').html(session.map(function (ms, index) {
            return '<li><span class="f-nr">' + (index + 1) + '.</span><span class="f-ms">' + SpeedCubing.formatTime(ms) + '</span></li>';
        }).join('')).scrollTop(100000);
    },

    resetSession: function() {
        var timer = SpeedCubing.timer;
        SpeedCubing.save({session: []});
        timer.ms = 0;
        $('#timer-time').html(SpeedCubing.timeDigits(0));
        SpeedCubing.showSession();
        SpeedCubing.showTimerInfo();
        SpeedCubing.setTimerState('idle');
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
        $('body').addClass('f-timer');
    },

    closeTimer: function() {
        var timer = SpeedCubing.timer;
        clearTimeout(timer.hold);
        clearInterval(timer.tick);
        $('body').removeClass('f-timer');
        SpeedCubing.unlockScreen();
        SpeedCubing.showAlgo();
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
                SpeedCubing.settings.session.push(timer.ms);
                SpeedCubing.save({session: SpeedCubing.settings.session});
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
    // time is not running (while it runs #timer-cover is over all of them, so any tap is a stop)
    timerSkip: function(event) {
        var target = $(event.target);
        return target.closest('button, #timer-header').length > 0 ||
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
            }
        });
    }
};

SpeedCubing.init();
SpeedCubing.load();

$('#algModal').on('show.bs.modal', function (event) {
    var button = $(event.relatedTarget),
        id = button.data('alg-id'),
        modal = $(this);

    var algorithm = SpeedCubing.get(id),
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

    var isInFilter = SpeedCubing.settings.favorites.some(function (key) {
        return key === id
    });
    $('#use-in-filter').prop('checked', isInFilter);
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
        $('#settings input[name="option-show"]').not(input).prop('checked', false).parent('.btn').removeClass('active');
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

$('#open-timer').click(function () {
    $(this).blur();
    SpeedCubing.openTimer();
});

$('#reportModal').on('show.bs.modal', function () {
    SpeedCubing.showReport();
});
$('#reportModal').on('click', 'tr[data-alg-id]', function () {
    $('#reportModal').modal('hide');
    SpeedCubing.openTimer($(this).data('alg-id'));
});
$('#report-train').click(function () {
    $('#reportModal tr[data-alg-id]').first().click();
});

// close the menu on a tap outside it
$(document).on('click', function (event) {
    var menu = $('#navbarNavDropdown');
    if (menu.hasClass('show') && !$(event.target).closest('#settings').length) {
        menu.collapse('hide');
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
    if (!$('body').hasClass('f-timer')) {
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
    if ($('body').hasClass('f-timer') && event.which === 32 && !$('#prompt').length) {
        event.preventDefault();
        SpeedCubing.timerRelease();
    }
});

$('#timer-close').click(function () {
    SpeedCubing.closeTimer();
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
    SpeedCubing.confirm('Reset the times of the timer?', 'Reset', SpeedCubing.resetSession);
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
