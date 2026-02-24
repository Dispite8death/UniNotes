const app = {
    config: {
        bells: [
            { start: "08:30", end: "10:00" }, { start: "10:10", end: "11:40" },
            { start: "11:50", end: "13:20" }, { start: "13:50", end: "15:20" },
            { start: "15:30", end: "17:00" }, { start: "17:10", end: "18:40" },
            { start: "18:50", end: "20:20" }, { start: "20:30", end: "22:00" }
        ],
        calendar: [
            { start: "2025-09-01", end: "2025-09-07", type: "Числитель" },
            { start: "2025-09-08", end: "2025-09-14", type: "Знаменатель" },
            { start: "2025-09-15", end: "2025-09-21", type: "Числитель" },
            { start: "2025-09-22", end: "2025-09-28", type: "Знаменатель" },
            { start: "2025-09-29", end: "2025-10-05", type: "Числитель" },
            { start: "2025-10-06", end: "2025-10-12", type: "Знаменатель" }
        ]
    },
    subgroup: '1',

    init() {
        this.setupEventListeners();
        this.updateDateInfo();
        this.loadSchedule();
        this.updateBellStatus();
        setInterval(() => this.updateBellStatus(), 60000);
    },

    setupEventListeners() {
        // Subgroup change (визуально только, без API)
        document.getElementById('subgroup-select').onchange = (e) => {
            this.subgroup = e.target.value;
            this.loadSchedule();
        };

        // Drawer
        document.getElementById('hw-drawer-handle').onclick = () => {
            document.getElementById('hw-drawer').classList.toggle('open');
        };
        document.getElementById('btn-close-drawer').onclick = () => {
            document.getElementById('hw-drawer').classList.remove('open');
        };
    },

    getWeekType() {
        const today = new Date().toISOString().split('T')[0];
        for (let week of this.config.calendar) {
            if (today >= week.start && today <= week.end) {
                return week.type;
            }
        }
        return "Числитель";
    },

    updateDateInfo() {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        document.getElementById('current-date').innerText = now.toLocaleDateString('ru-RU', options);

        const weekType = this.getWeekType();
        const badge = document.getElementById('week-type-badge');
        badge.innerText = weekType;
        badge.className = `badge ${weekType === 'Числитель' ? 'numerator' : 'denominator'}`;
    },

    updateBellStatus() {
        const now = new Date();
        const timeStr = now.toTimeString().substr(0, 5);
        let currentBellIndex = this.config.bells.findIndex(b => timeStr >= b.start && timeStr < b.end);

        const el = document.getElementById('bell-status');
        if (currentBellIndex >= 0) {
            const bell = this.config.bells[currentBellIndex];
            el.innerText = `🔥 ${currentBellIndex + 1} пара (${bell.start} - ${bell.end})`;
            el.style.background = "#d1fae5";
            el.style.color = "#065f46";
        } else {
            el.innerText = `☕ Перемена`;
            el.style.background = "#fef3c7";
            el.style.color = "#92400e";
        }

        return currentBellIndex;
    },

    async loadSchedule() {
        try {
            const res = await fetch(`/api/schedule/today?subgroup=${this.subgroup}`);
            if (!res.ok) throw new Error('API не доступен');

            const data = await res.json();
            const weekType = this.getWeekType();

            const filtered = data.filter(item => item.week_type === 'all' || item.week_type === weekType);

            this.renderActiveLessons(filtered);
            this.renderScheduleList(filtered);
        } catch (e) {
            console.error(e);
            document.getElementById('active-lessons-container').innerHTML =
                '<div class="section-card"><p>⚠️ Расписание временно недоступно</p></div>';
            document.getElementById('today-schedule-list').innerHTML = '';
        }
    },

    renderActiveLessons(schedule) {
        const container = document.getElementById('active-lessons-container');
        const currentBellIndex = this.updateBellStatus();

        if (schedule.length === 0) {
            container.innerHTML = '<div class="section-card"><p>Сегодня пар нет 🎉</p></div>';
            return;
        }

        const currentLesson = schedule.find(l => l.bell_number === currentBellIndex + 1);
        const nextLesson = schedule.find(l => l.bell_number === currentBellIndex + 2);

        let html = '<div class="lessons-grid">';

        if (currentLesson) {
            html += this.createLessonCard(currentLesson, 'current');
        }
        if (nextLesson) {
            html += this.createLessonCard(nextLesson, 'next');
        }

        if (!currentLesson && !nextLesson) {
            html = '<div class="section-card"><p>Пары на сегодня закончились</p></div>';
        }

        html += '</div>';
        container.innerHTML = html;
    },

    createLessonCard(lesson, type) {
        const bell = this.config.bells[lesson.bell_number - 1];
        return `
            <div class="lesson-card ${type}">
                <h4>${lesson.subject_name} (${type === 'current' ? 'Идёт сейчас' : 'Следующая'})</h4>
                <div class="lesson-info">
                    <span class="lesson-label">👨‍🏫</span>
                    <span>${lesson.teacher_name}</span>
                    <span class="lesson-label">🚪</span>
                    <span>${lesson.lesson_type}</span>
                    <span class="lesson-label">📖/</span>
                    <span>${lesson.room}</span>
                    <span class="lesson-label">⏰</span>
                    <span>${bell.start} - ${bell.end}</span>
                    <span class="lesson-label">📊</span>
                    <span>${lesson.subgroup === 'all' ? 'Все' : lesson.subgroup + ' подгруппа'}</span>
                </div>
            </div>
        `;
    },

    renderScheduleList(schedule) {
        const list = document.getElementById('today-schedule-list');
        if (!list) return;

        if (schedule.length === 0) {
            list.innerHTML = '<p>Пар нет</p>';
            return;
        }

        list.innerHTML = schedule.map(item => {
            const bell = this.config.bells[item.bell_number - 1];
            return `
                <div class="schedule-item">
                    <div class="schedule-time">
                        ${item.bell_number} пара
                        <br><small>${bell.start} - ${bell.end}</small>
                    </div>
                    <div class="schedule-details">
                        <div class="schedule-name">${item.subject_name}</div>
                        <div class="schedule-teacher">${item.teacher}</div>
                    </div>
                    <div class="schedule-room">${item.room}</div>
                </div>
            `;
        }).join('');
    }
};

app.init();