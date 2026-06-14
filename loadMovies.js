async function fetchAndRenderMoviesData(apiUrl, containerId, isSoonPage = false) {
    try {
        const response = await fetch(apiUrl);
        if (!response.ok) throw new Error('Помилка мережі при отриманні фільмів');

        const movies = await response.json();
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';

        if (movies.length === 0) {
            const emptyMessage = isSoonPage
                ? 'Поки що немає анонсів нових фільмів.'
                : 'Наразі в афіші немає активних фільмів.';
            container.innerHTML = `<p class="movies-empty-msg">${emptyMessage}</p>`;
            return;
        }

        movies.forEach(movie => {
            container.innerHTML += `
                <a href="movie-details?id=${movie.id}" class="movie-card-link">
                    <div class="movie-card">
                        <div class="movie-poster">
                            <img src="${movie.image_url}" alt="${movie.title}">
                        </div>
                        <div class="movie-info">
                            <h2>${movie.title}</h2>
                            <h3>Жанр</h3> 
                            <p>${movie.genre}</p>
                            <h3>${isSoonPage ? "Очікуваний рейтинг" : "Рейтинг"}</h3> 
                            <p>${movie.rating}/10</p>
                            <h3>${isSoonPage ? "Сюжет анонсу" : "Сюжет"}</h3> 
                            <p>${movie.description || 'Опис відсутній'}</p>
                        </div>
                    </div>
                </a>
            `;
        });

    } catch (error) {
        console.error(`Не вдалося завантажити дані для контейнера ${containerId}:`, error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Если браузер зашел на soon.html — сработает этот роут
    if (document.getElementById('soon-container')) {
        fetchAndRenderMoviesData('/api/movies-soon', 'soon-container', true);
    }

    if (document.getElementById('movies-container')) {
        fetchAndRenderMoviesData('/api/movies', 'movies-container', false);
    }
});