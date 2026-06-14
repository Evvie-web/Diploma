document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const movieId = urlParams.get('id');
    const container = document.getElementById('movie-detail-container');

    if (!movieId) {
        if (container) {
            container.innerHTML = '<h2 class="detail-error-msg">Помилка: ID фільму не передано!</h2>';
        }
        return;
    }

    let selectedSessionId = null;
    let selectedSeatId = null;

    try {
        // Завантаження та виведення інформації про фільм
        const movieResponse = await fetch(`/api/movies/${movieId}`);
        if (!movieResponse.ok) throw new Error('Помилка мережі при отриманні даних фільму');

        const movieData = await movieResponse.json();
        const movie = Array.isArray(movieData) ? movieData[0] : movieData;

        if (!movie || !movie.title) {
            if (container) {
                container.innerHTML = '<h2 class="detail-error-msg">Фільм не знайдено в базі даних.</h2>';
            }
            return;
        }

        // Логіка пресейлу
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        let bookingBlockHtml = '';

        if (movie.is_soon && movie.start_date) {
            const premiereDate = new Date(movie.start_date);
            premiereDate.setHours(0, 0, 0, 0);

            const timeDiff = premiereDate.getTime() - now.getTime();
            const daysUntilPremiere = Math.ceil(timeDiff / (1000 * 3600 * 24));

            if (daysUntilPremiere > 7) {
                bookingBlockHtml = `
                    <div class="booking-section text-center">
                        <span class="status-badge-grey">🍿 Прем'єра через ${daysUntilPremiere} днів! Продаж квитків ще не розпочався.</span>
                    </div>
                `;
            } else {
                bookingBlockHtml = `
                    <div class="booking-section">
                        <div class="text-center margin-bottom-20">
                            <span class="status-badge-pink">🔥 Допрем'єрний продаж квитків відкрито!</span>
                        </div>
                        <h3>Оберіть допрем'єрний сеанс:</h3>
                        <div id="sessions-container" class="buttons-horizontal-flex">
                            <p>Пошук допрем'єрних сеансів...</p>
                        </div>
                        <div id="hall-layout-block" class="hall-layout-block text-center">
                            <div class="screen-line">Екран</div>
                            <div id="seats-grid" class="seats-interactive-grid"></div>
                            <button id="btn-confirm-booking" class="btn-main-action">Купити квиток</button>
                        </div>
                    </div>
                `;
            }
        } else {
            bookingBlockHtml = `
                <div class="booking-section">
                    <h3>Оберіть сеанс:</h3>
                    <div id="sessions-container" class="buttons-horizontal-flex">
                        <p>Пошук доступних сеансів...</p>
                    </div>
                    <div id="hall-layout-block" class="hall-layout-block text-center">
                        <div class="screen-line">Екран</div>
                        <div id="seats-grid" class="seats-interactive-grid"></div>
                        <button id="btn-confirm-booking" class="btn-main-action">Купити квиток</button>
                    </div>
                </div>
            `;
        }

        if (container) {
            container.innerHTML = `
                <div class="movie-detail-page">
                    <div class="movie-main-info">
                        <div class="movie-poster">
                            <img src="${movie.image_url || ''}" alt="${movie.title}">
                        </div>
                        <div class="movie-specs-table">
                            <h1>${movie.title}</h1>
                            <p><strong>Вікові обмеження:</strong> <span class="age-highlight">${movie.age_restriction || '0+'}</span></p>
                            <p><strong>Рік:</strong> ${movie.movie_year || '---'}</p>
                            <p><strong>Оригінальна назва:</strong> <span class="original-title-italic">${movie.original_title || '---'}</span></p>
                            <p><strong>Режисер:</strong> ${movie.director || '---'}</p>
                            <p><strong>Рейтинг глядачів:</strong> <span class="rating-highlight">${movie.rating || '0'}/10</span></p>
                            <p><strong>Жанр:</strong> ${movie.genre || '---'}</p>
                            <p><strong>Тривалість:</strong> ${movie.duration || '---'}</p>
                            <p><strong>Виробництво:</strong> ${movie.country || '---'}</p>
                            <p><strong>Студія:</strong> ${movie.studio || '---'}</p>
                            <p><strong>Сценарій:</strong> ${movie.screenplay || '---'}</p>
                            <p><strong>У головних ролях:</strong> <span>${movie.actors || '---'}</span></p>
                            
                            ${movie.inclusive_adaptation ? `
                                <div class="inclusive-box">
                                    <strong>Інклюзивна адаптація:</strong> ${movie.inclusive_adaptation}
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    <div class="movie-description-block">
                        <h3>Сюжет фільму:</h3>
                        <p class="movie-description-text">${movie.description || 'Опис відсутній.'}</p>
                    </div>

                    ${bookingBlockHtml}
                </div>
            `;
        }

        // Завантаження та групування сеансів з БД
        const sessionsContainer = document.getElementById('sessions-container');
        if (sessionsContainer) {
            const sessionsResponse = await fetch(`/api/movies/${movieId}/sessions`);
            const sessions = await sessionsResponse.json();

            if (sessions.length === 0) {
                sessionsContainer.innerHTML = '<p class="no-sessions-msg">На жаль, активних сеансів для цього фільму немає.</p>';
            } else {
                sessionsContainer.innerHTML = '';
                sessionsContainer.className = "sessions-vertical-flex";

                const groupedSessions = {};
                let hasFutureSessions = false;
                const currentTime = new Date();

                sessions.forEach(session => {
                    const sessionDate = new Date(session.start_time);
                    if (sessionDate < currentTime) return;

                    hasFutureSessions = true;
                    const dateKey = sessionDate.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
                    if (!groupedSessions[dateKey]) groupedSessions[dateKey] = [];
                    groupedSessions[dateKey].push(session);
                });

                if (!hasFutureSessions) {
                    sessionsContainer.innerHTML = '<p class="no-sessions-msg">Всі сеанси цього фільму вже завершились.</p>';
                } else {
                    for (const date in groupedSessions) {
                        const dayBlock = document.createElement('div');
                        dayBlock.className = "day-schedule-block";
                        dayBlock.innerHTML = `<h4>${date}</h4>`;

                        const buttonsFlex = document.createElement('div');
                        buttonsFlex.className = "buttons-horizontal-flex";

                        groupedSessions[date].forEach(session => {
                            const timeStr = new Date(session.start_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
                            const btn = document.createElement('button');
                            btn.className = "session-time-btn";
                            btn.innerHTML = `${timeStr}<br><span class="session-btn-info">${session.format} • ${session.price} грн</span>`;

                            btn.addEventListener('click', () => {
                                document.querySelectorAll('.session-time-btn').forEach(b => {
                                    b.classList.remove('selected-session');
                                });
                                btn.classList.add('selected-session');

                                selectedSessionId = session.session_id;
                                selectedSeatId = null;
                                loadSeatsGrid(session.session_id);
                            });
                            buttonsFlex.appendChild(btn);
                        });
                        dayBlock.appendChild(buttonsFlex);
                        sessionsContainer.appendChild(dayBlock);
                    }
                }
            }
        }
    } catch (error) {
        console.error('Критична помилка завантаження сеансів:', error);
    }

    // Сітка залів
    async function loadSeatsGrid(sessionId) {
        try {
            const response = await fetch(`/api/sessions/${sessionId}/seats`);
            const seats = await response.json();
            const seatsGrid = document.getElementById('seats-grid');
            const layoutBlock = document.getElementById('hall-layout-block');

            if (!seatsGrid || !layoutBlock) return;

            seatsGrid.innerHTML = '';
            layoutBlock.classList.add('show');

            const maxColumns = Math.max(...seats.map(s => s.seat_number));
            seatsGrid.style.gridTemplateColumns = `repeat(${maxColumns}, 40px)`;

            seats.forEach(seat => {
                const seatBtn = document.createElement('div');
                seatBtn.className = "seat-button " + (seat.is_occupied ? "occupied" : "free");

                if (seat.is_occupied) {
                    seatBtn.innerHTML = `${seat.row_number}-${seat.seat_number}<br><span class="occupied-x">X</span>`;
                } else {
                    seatBtn.innerHTML = `${seat.row_number}-${seat.seat_number}`;

                    seatBtn.addEventListener('click', () => {
                        document.querySelectorAll('.seat-button.selected').forEach(s => {
                            s.classList.remove('selected');
                        });
                        seatBtn.classList.add('selected');
                        selectedSeatId = seat.seat_id;
                    });
                }
                seatsGrid.appendChild(seatBtn);
            });
        } catch (error) {
            console.error('Помилка завантаження карти місць:', error);
        }
    }

    // Оплата та придбання квитків
    document.body.addEventListener('click', async (e) => {
        if (e.target && e.target.id === 'btn-confirm-booking') {
            const userId = localStorage.getItem('userId');

            if (!userId) {
                alert('Щоб придбати квиток, будь ласка, увійдіть до Особистого кабінету!');
                return;
            }

            if (!selectedSessionId || !selectedSeatId) {
                alert('Будь ласка, оберіть сеанс та вільне місце в залі!');
                return;
            }

            const oldModal = document.getElementById('payment-modal');
            if (oldModal) oldModal.remove();

            const payModal = document.createElement('div');
            payModal.id = 'payment-modal';
            payModal.className = "payment-overlay";

            payModal.innerHTML = `
                <div class="payment-card-form"> 
                    <span id="close-pay" class="close-payment-btn">&times;</span> 
                    <h3>Оплата квитка</h3> 
                    <form id="pay-form"> 
                        <div class="form-group-row"> 
                            <label>Номер картки</label> 
                            <input type="text" placeholder="4441 1111 2222 3333" maxlength="19" required> 
                        </div> 
                        <div class="form-flex-row"> 
                            <div class="form-flex-col"> 
                                <label>Термін дії</label> 
                                <input type="text" placeholder="12/28" maxlength="5" required> 
                            </div> 
                            <div class="form-flex-col"> 
                                <label>CVV</label> 
                                <input type="password" placeholder="***" maxlength="3" required> 
                            </div> 
                        </div> 
                        <button type="submit" id="btn-submit-pay" class="btn-submit-payment">Підтвердити та сплатити</button> 
                    </form> 
                </div>
            `;

            document.body.insertAdjacentElement('afterbegin', payModal);
            document.body.style.overflow = 'hidden';

            function unlockScroll() {
                document.body.style.overflow = '';
            }

            document.getElementById('close-pay').addEventListener('click', () => {
                payModal.remove();
                unlockScroll();
            });

            document.getElementById('pay-form').addEventListener('submit', async (event) => {
                event.preventDefault();
                const submitBtn = document.getElementById('btn-submit-pay');

                submitBtn.disabled = true;
                submitBtn.classList.add('loading-btn');
                submitBtn.textContent = 'Обробка платежу...';

                // Імітація затримки оплати
                setTimeout(async () => {
                    try {
                        const response = await fetch('/api/tickets/book', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ userId, sessionId: selectedSessionId, seatId: selectedSeatId })
                        });

                        const data = await response.json();

                        if (response.ok && data.success) {
                            alert('Дякуємо! Оплата пройшла успішно. Квиток придбано!');
                            payModal.remove();
                            unlockScroll();
                            loadSeatsGrid(selectedSessionId);
                        } else {
                            alert(data.error || 'Помилка при купівлі квитка');
                            submitBtn.disabled = false;
                            submitBtn.classList.remove('loading-btn');
                            submitBtn.textContent = 'Підтвердити та сплатити';
                        }
                    } catch (error) {
                        console.error('Помилка транзакції:', error);
                        alert('Не вдалося зв’язатися з банком');
                        submitBtn.disabled = false;
                        submitBtn.classList.remove('loading-btn');
                        submitBtn.textContent = 'Підтвердити та сплатити';
                    }
                }, 2000);
            });
        }
    });
});