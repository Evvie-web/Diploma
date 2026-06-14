async function loadSliderMovies() {
    try {
        const response = await fetch('/api/movies-top');
        if (!response.ok) throw new Error('Помилка мережі при завантаженні слайдера');

        const topMovies = await response.json();
        const slider = document.getElementById('slider');

        if (!slider) return;
        slider.innerHTML = '';

        if (topMovies.length === 0) {
            slider.innerHTML = '<p class="slider-empty-msg">Наразі немає активних拂льмів для показу</p>';
            return;
        }

        topMovies.forEach(movie => {
            slider.innerHTML += `
                <div class="film">
                    <a href="movie-details?id=${movie.id}" class="slider-link">
                        <img src="${movie.image_url}" alt="${movie.title}">
                        <div class="slider-film-title">
                            ${movie.title}
                        </div>
                    </a>
                </div>
            `;
        });

        // Ініціалізація логіки руху
        initSliderMovementLogic();

    } catch (error) {
        console.error('Помилка завантаження слайдера:', error);
    }
}

function initSliderMovementLogic() {
    const slider = document.getElementById('slider');
    const films = document.querySelectorAll('.film'); /* Повернули ваш орігінальний селектор */
    const dotsContainer = document.getElementById('dotsContainer');
    const prevBtn = document.querySelector('.prev-btn');
    const nextBtn = document.querySelector('.next-btn');

    if (!slider || films.length === 0) return;

    if (dotsContainer) dotsContainer.innerHTML = '';

    films.forEach((_, index) => {
        const dot = document.createElement('div');
        dot.classList.add('dot');
        if (index === 0) dot.classList.add('active');

        dot.addEventListener('click', () => {
            slider.scrollTo({
                left: films[index].offsetLeft - slider.offsetLeft,
                behavior: 'smooth'
            });
        });
        if (dotsContainer) dotsContainer.appendChild(dot);
    });

    const dots = document.querySelectorAll('.dot');

    slider.addEventListener('scroll', () => {
        const scrollLeft = slider.scrollLeft;
        const sliderWidth = slider.offsetWidth;

        films.forEach((film, index) => {
            const filmLeft = film.offsetLeft - slider.offsetLeft;
            if (scrollLeft >= filmLeft - sliderWidth / 2 && scrollLeft < filmLeft + film.offsetWidth - sliderWidth / 2) {
                if (dots.length > 0) {
                    dots.forEach(d => d.classList.remove('active'));
                    if (dots[index]) dots[index].classList.add('active');
                }
            }
        });
    });

    const stepScroll = 300;

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            if (slider.scrollLeft + slider.offsetWidth >= slider.scrollWidth - 10) {
                slider.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
                slider.scrollBy({ left: stepScroll, behavior: 'smooth' });
            }
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (slider.scrollLeft <= 10) {
                slider.scrollTo({ left: slider.scrollWidth, behavior: 'smooth' });
            } else {
                slider.scrollBy({ left: -stepScroll, behavior: 'smooth' });
            }
        });
    }

    slider.addEventListener('wheel', (e) => {
        e.preventDefault();
        slider.scrollLeft += e.deltaY * 1.2;
    }, { passive: false });
}

document.addEventListener('DOMContentLoaded', loadSliderMovies);