const subjectsPage = {
    init() {
        this.setupEventListeners();
        this.loadSubjects();
    },

    setupEventListeners() {
        document.getElementById('btn-add-subject').onclick = () => {
            this.openModal();
        };

        document.getElementById('btn-modal-cancel').onclick = () => {
            this.closeModal();
        };

        document.getElementById('btn-modal-save').onclick = () => {
            this.saveSubject();
        };

        document.getElementById('modal-subject').onclick = (e) => {
            if (e.target.id === 'modal-subject') {
                this.closeModal();
            }
        };
    },

    async loadSubjects() {
        try {
            const res = await fetch('/api/subjects');
            const data = await res.json();
            const grid = document.getElementById('subjects-grid');

            if (data.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <h3>📭 Пока нет предметов</h3>
                        <p>Нажмите "+ Добавить предмет" чтобы создать первый</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = data.map(subject => `
                <div class="subject-card">
                    <div class="subject-actions">
                        <button class="action-btn btn-edit" 
                                onclick="subjectsPage.openModal(${subject.id}, '${subject.name}', '${subject.teacher || ''}')" 
                                title="Редактировать">✏️</button>
                        <button class="action-btn btn-delete" 
                                onclick="subjectsPage.deleteSubject(${subject.id})" 
                                title="Удалить">🗑️</button>
                    </div>
                    <h3>${subject.name}</h3>
                    <div class="subject-info">
                        <span>👨‍🏫 ${subject.teacher || 'Не указан'}</span>
                    </div>
                </div>
            `).join('');
        } catch (e) {
            console.error('Ошибка загрузки предметов:', e);
            document.getElementById('subjects-grid').innerHTML =
                '<p style="color: var(--danger)">Ошибка загрузки данных</p>';
        }
    },

    openModal(id = null, name = '', teacher = '') {
        const modal = document.getElementById('modal-subject');
        const title = document.getElementById('modal-title');
        const idField = document.getElementById('subject-id');
        const nameField = document.getElementById('subject-name');
        const teacherField = document.getElementById('subject-teacher');

        if (id) {
            title.innerText = 'Редактировать предмет';
            idField.value = id;
            nameField.value = name;
            teacherField.value = teacher;
        } else {
            title.innerText = 'Добавить предмет';
            idField.value = '';
            nameField.value = '';
            teacherField.value = '';
        }

        modal.style.display = 'flex';
        nameField.focus();
    },

    closeModal() {
        document.getElementById('modal-subject').style.display = 'none';
    },

    async saveSubject() {
        const id = document.getElementById('subject-id').value;
        const name = document.getElementById('subject-name').value;
        const teacher = document.getElementById('subject-teacher').value;

        if (!name.trim()) {
            alert('⚠️ Введите название предмета');
            return;
        }

        try {
            const url = id ? `/api/subjects/${id}` : '/api/subjects';
            const method = id ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, teacher })
            });

            if (!res.ok) throw new Error('Ошибка сохранения');

            this.closeModal();
            this.loadSubjects();
        } catch (e) {
            console.error(e);
            alert('❌ Ошибка при сохранении');
        }
    },

    async deleteSubject(id) {
        const confirmed = confirm('⚠️ Вы уверены?\n\nВсе конспекты и записи по этому предмету будут удалены!');
        if (!confirmed) return;

        try {
            const res = await fetch(`/api/subjects/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Ошибка удаления');
            this.loadSubjects();
        } catch (e) {
            console.error(e);
            alert('❌ Ошибка при удалении');
        }
    }
};

subjectsPage.init();