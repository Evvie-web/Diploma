const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
    user: 'cinelabadmin',
    host: 'dpg-d8nbg4ernols73didatg-a.frankfurt-postgres.render.com',
    database: 'cinema_db_bmuf',
    password: 'wEoUXt7j67s5gcR9rQI1nWJC7uR4tI4s',
    port: 5432,
    ssl: {
        rejectUnauthorized: false
    }
});

pool.connect((err, client, release) => {
    if (err) {
        return console.error('Помилка підключення до хмарної СУБД:', err.stack);
    }
    console.log('Успішно підключено до хмарної бази даних Render (Німеччина)!');
    release();
});

app.use(express.static(path.join(__dirname)));
app.use(express.json());

// 1. МАРШРУТИ ДЛЯ ДИНАМІЧНОГО ВІДОБРАЖЕННЯ HTML СТОРІНОК
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/movies', (req, res) => {
    res.sendFile(path.join(__dirname, 'movies.html'));
});

app.get('/movie-details', (req, res) => {
    res.sendFile(path.join(__dirname, 'movie-details.html'));
});

app.get('/soon', (req, res) => {
    res.sendFile(path.join(__dirname, 'soon.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'login.html'));
});

// 2. REST API ДЛЯ РОБОТИ З СУБД POSTGRESQL (ФІЛЬМИ)
app.get('/api/movies', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM movies WHERE is_soon = false ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка завантаження афіші:', err.message);
        // Повертаємо помилку у форматі JSON, щоб фронтенд не падав при обробці fetch
        res.status(500).json({ error: 'Помилка сервера при завантаженні афіші' });
    }
});

app.get('/api/movies-soon', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM movies WHERE is_soon = true ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка завантаження анонсів скоро у кіно:', err.message);
        res.status(500).json({ error: 'Помилка сервера при завантаженні фільмів "Скоро у кіно"' });
    }
});

app.get('/api/movies/:id', async (req, res) => {
    try {
        const movieId = req.params.id;
        const result = await pool.query('SELECT * FROM movies WHERE id = $1', [movieId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Фільм не знайдено в базі даних' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Помилка бази даних для ID фільму:', err.message);
        res.status(500).json({ error: 'Внутрішня помилка сервера при отриманні деталей фільму' });
    }
});

app.get('/api/movies-top', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM movies WHERE is_soon = false ORDER BY rating DESC');
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка завантаження топ-фільмів:', err.message);
        res.status(500).json({ error: 'Помилка сервера при завантаженні топ-фільмів' });
    }
});

// 3. REST API ДЛЯ АВТОРИЗАЦІЇ ТА КЕРУВАННЯ КОРИСТУВАЧАМИ
app.post('/api/register', async (req, res) => {
    try {
        const { name, surname, birthdate, phone, email, password } = req.body;

        const userExists = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ error: 'Користувач з таким email вже існує!' });
        }

        await pool.query(
            'INSERT INTO users (name, surname, birth_date, phone, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)',
            [name, surname, birthdate, phone, email, password]
        );

        res.status(201).json({ success: true, message: 'Реєстрація успішна!' });
    } catch (err) {
        console.error('Помилка бази даних при реєстрації:', err.message);
        res.status(500).json({ error: 'Внутрішня помилка сервера при реєстрації' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(400).json({ error: 'Невірний email або пароль' });
        }

        const user = result.rows[0];

        if (user.password_hash !== password) {
            return res.status(400).json({ error: 'Невірний email або пароль' });
        }

        res.json({ success: true, message: 'Вхід успішний!', user: { id: user.id, name: user.name } });
    } catch (err) {
        console.error('Помилка автентифікації:', err.message);
        res.status(500).json({ error: 'Внутрішня помилка сервера при вході' });
    }
});

app.get('/api/user-tickets/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;

        const queryText = `
            SELECT
                t.id AS ticket_id,
                t.seat_id,
                s.price,           -- 💡 ОДИН СИМВОЛ: змінили t.price на s.price
                m.title AS movie_title,
                m.image_url,
                s.start_time
            FROM tickets t
                     JOIN sessions s ON t.session_id = s.id
                     JOIN movies m ON s.movie_id = m.id
            WHERE t.user_id = $1
            ORDER BY t.purchase_date DESC
        `;

        const result = await pool.query(queryText, [userId]);
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка завантаження квитків з PostgreSQL:', err.message);
        res.status(500).json([]);
    }
});

// 4. REST API ДЛЯ ІНТЕРАКТИВНОЇ КАРТИ МІСЦЬ ТА ПРИДБАННЯ КВИТКІВ
app.get('/api/movies/:id/sessions', async (req, res) => {
    try {
        const movieId = req.params.id;
        const queryText = `
            SELECT s.id AS session_id, s.start_time, s.format, s.price, COALESCE(h.name, 'Зал') AS hall_name
            FROM sessions s
            LEFT JOIN halls h ON s.hall_id = h.id
            WHERE s.movie_id = $1 AND s.is_active = true
            ORDER BY s.start_time ASC
        `;
        const result = await pool.query(queryText, [movieId]);
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка отримання сеансів з бази даних:', err.message);
        // Виправлено: повертаємо JSON замість звичайного тексту .send()
        res.status(500).json({ error: 'Помилка сервера при отриманні сеансів' });
    }
});

app.get('/api/sessions/:id/seats', async (req, res) => {
    try {
        const sessionId = req.params.id;
        const queryText = `
            SELECT st.id AS seat_id, st.row_number, st.seat_number,
                   (CASE WHEN t.id IS NOT NULL THEN true ELSE false END) AS is_occupied
            FROM sessions s
            JOIN seats st ON s.hall_id = st.hall_id
            LEFT JOIN tickets t ON t.session_id = s.id AND t.seat_id = st.id
            WHERE s.id = $1
            ORDER BY st.row_number ASC, st.seat_number ASC
        `;
        const result = await pool.query(queryText, [sessionId]);
        res.json(result.rows);
    } catch (err) {
        console.error('Помилка генерації карти місць залу:', err.message);
        res.status(500).json({ error: 'Помилка сервера при отриманні карти місць' });
    }
});

app.post('/api/tickets/book', async (req, res) => {
    try {
        const { userId, sessionId, seatId } = req.body;

        const checkTicket = await pool.query(
            'SELECT * FROM tickets WHERE session_id = $1 AND seat_id = $2',
            [sessionId, seatId]
        );
        if (checkTicket.rows.length > 0) {
            return res.status(400).json({ error: 'Це місце вже заброньоване іншим клієнтом!' });
        }

        await pool.query(
            'INSERT INTO tickets (user_id, session_id, seat_id) VALUES ($1, $2, $3)',
            [userId, sessionId, seatId]
        );

        res.json({ success: true, message: 'Квиток успішно придбано!' });
    } catch (err) {
        console.error('Помилка транзакції бронювання в PostgreSQL:', err.message);
        res.status(500).json({ error: 'Внутрішня помилка сервера при бронуванні' });
    }
});

// 5. ЗАПУСК СЕРВЕРА NODE.JS
app.listen(PORT, () => {
    console.log(`Сервер успішно запущено на протоколі http://localhost:${PORT}`);
});