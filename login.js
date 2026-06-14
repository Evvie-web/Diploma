document.addEventListener("DOMContentLoaded", function() {
    const cabinetBlock = document.getElementById('cabinet-block');
    const noAuthBlock = document.getElementById('no-auth-block');
    const cabinetUserName = document.getElementById('cabinet-user-name');
    const btnLogout = document.getElementById('btn-logout');

    function checkAuth() {
        const userId = localStorage.getItem('userId');
        const userName = localStorage.getItem('userName');

        if (userId && userName) {
            // Користувач увійшов — керуємо блоками через CSS-класи
            if (noAuthBlock) noAuthBlock.classList.add('hidden-block');
            if (cabinetBlock) cabinetBlock.classList.remove('hidden-block');
            if (cabinetUserName) cabinetUserName.textContent = userName;

            // Завантажуємо квитки з бази даних через API
            loadUserTickets(userId);
        } else {
            // Користувач не увійшов — показуємо початковий екран-заглушку
            if (noAuthBlock) noAuthBlock.classList.remove('hidden-block');
            if (cabinetBlock) cabinetBlock.classList.add('hidden-block');
        }
    }

    async function loadUserTickets(userId) {
        const ticketsContainer = document.getElementById('tickets-container');
        if (!ticketsContainer) return;

        try {
            const response = await fetch(`/api/user-tickets/${userId}`);
            const tickets = await response.json();

            if (tickets.length === 0) {
                ticketsContainer.innerHTML = '<p class="tickets-loading">У вас поки що немає замовлених квитків.</p>';
                return;
            }

            ticketsContainer.innerHTML = '';

            tickets.forEach(ticket => {
                const dateHtml = new Date(ticket.start_time).toLocaleString('uk-UA', {
                    day: 'numeric',
                    month: 'long',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                ticketsContainer.innerHTML += `
                    <div class="ticket-card">
                        <img src="${ticket.image_url}" alt="${ticket.movie_title}" class="ticket-img">
                        <div class="ticket-info">
                            <h4>${ticket.movie_title}</h4>
                            <p class="ticket-session">Сеанс: ${dateHtml}</p>
                            <p class="ticket-details">Місце ID: ${ticket.seat_id} | Ціна: ${ticket.price} грн</p>
                        </div>
                    </div>
                `;
            });
        } catch (error) {
            console.error('Помилка завантаження квитків:', error);
            ticketsContainer.innerHTML = '<p class="tickets-loading" style="color: #d21034;">Не вдалося завантажити квитки.</p>';
        }
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            localStorage.removeItem('userId');
            localStorage.removeItem('userName');
            checkAuth();
        });
    }
    checkAuth();

    // Логіка відкриття та переключення модальних вікон
    const wrapper = document.querySelector('.wrapper');
    const loginLink = document.querySelector('.login-link');
    const registerLink = document.querySelector('.register-link');
    const iconClose = document.querySelector('.icon-close');

    const openButtons = document.querySelectorAll('.open-login-btn, a[href="Personal.html"], a[href="login"]');
    const birthdateInput = document.getElementById('reg-birthdate');
    if (birthdateInput) {
        birthdateInput.addEventListener('focus', () => { birthdateInput.type = 'date'; });
        birthdateInput.addEventListener('blur', () => { if (!birthdateInput.value) birthdateInput.type = 'text'; });
    }

    if (!wrapper) return;

    openButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            wrapper.classList.add('active-popup');
        });
    });

    if (registerLink) {
        registerLink.addEventListener('click', (e) => {
            e.preventDefault();
            wrapper.classList.add('active');
        });
    }

    if (loginLink) {
        loginLink.addEventListener('click', (e) => {
            e.preventDefault();
            wrapper.classList.remove('active');
        });
    }

    if (iconClose) {
        iconClose.addEventListener('click', () => {
            wrapper.classList.remove('active-popup');
            wrapper.classList.remove('active');
        });
    }

    // Відправка даних реєстрації в базу
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('reg-name').value;
            const surname = document.getElementById('reg-surname').value;
            const birthdate = document.getElementById('reg-birthdate').value;
            const phone = document.getElementById('reg-phone').value;
            const email = document.getElementById('reg-email').value;
            const password = document.getElementById('reg-password').value;

            try {
                const response = await fetch('/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, surname, birthdate, phone, email, password })
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    alert('Реєстрація успішна! Тепер ви можете увійти.');
                    registerForm.reset();
                    wrapper.classList.remove('active');
                } else {
                    alert(data.error || 'Помилка при реєстрації');
                }
            } catch (error) {
                console.error('Помилка відправки форми реєстрації:', error);
                alert('Не вдалося зв’язатися з сервером');
            }
        });
    }

    // Логіка логіну
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    alert(`Вітаємо, ${data.user.name}! Вхід виконано успішно.`);
                    localStorage.setItem('userId', data.user.id);
                    localStorage.setItem('userName', data.user.name);
                    checkAuth();

                    wrapper.classList.remove('active-popup');
                } else {
                    alert(data.error || 'Невірний email або пароль');
                }
            } catch (error) {
                console.error('Помилка входу:', error);
                alert('Не вдалося виконати вхід');
            }
        });
    }
    // Заглушка для (забули пароль?)
    const forgotPasswordBtn = document.getElementById('btn-forgot-password');
    if (forgotPasswordBtn) {
        forgotPasswordBtn.addEventListener('click', (e) => {
            e.preventDefault();

            alert('Функція відновлення паролю тимчасово недоступна. Будь ласка, зверніться до служби підтримки в розділі "Контакти" або створіть новий акаунт.');
        });
    }``
});