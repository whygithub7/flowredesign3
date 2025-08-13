// TESTER 18+ Application
document.addEventListener('DOMContentLoaded', () => {
    // Application state
    const state = {
        currentSection: 'home',
        selectedKitId: null,
        selectedKit: null,
        currentQuestionIndex: 0,
        quizAnswers: [],
        sessionId: window.utils.generateSessionId(),
        estimatedAge: null,
        estimatedGender: null,
        relationshipStatus: null,
        purchaseFrequency: null,
        preferenceProfile: null,
        lightboxImages: [],
        currentLightboxIndex: 0,
        remainingKits: {} // Store remaining kits count for each product
    };

    // DOM elements
    const sections = {
        home: document.getElementById('home-section'),
        quiz: document.getElementById('quiz-section'),
        form: document.getElementById('form-section'),
        thankYou: document.getElementById('thank-you-section')
    };

    const productsGrid = document.getElementById('products-grid');
    const quizContent = document.getElementById('quiz-content');
    const quizProgress = document.getElementById('quiz-progress').querySelector('div');
    const currentQuestionSpan = document.getElementById('current-question');
    const totalQuestionsSpan = document.getElementById('total-questions');
    const selectedKitDisplay = document.getElementById('selected-kit-display');
    const orderForm = document.getElementById('order-form');
    const productModal = document.getElementById('product-modal');
    const lightboxOverlay = document.getElementById('lightbox-overlay');

    // Photo Slider variables
    let currentSlide = 0;
    let slideCount = 0;
    let sliderTouchStartX = 0;
    let sliderTouchEndX = 0;
    let autoSlideInterval;

    // Initialize application
    init();

    function init() {
        renderProducts();
        setupEventListeners();
        updateTotalQuestions();
        setupAnalytics();
        initSlider();
        
        // ЕДИНСТВЕННОЕ событие аналитики - начало заполнения формы
        let formStarted = false;
        if (orderForm) {
            orderForm.addEventListener('input', () => {
                if (!formStarted) {
                    formStarted = true;
                    sendAnalytics(); // Отправляем возраст+пол+товар
                }
            });
        }
        
        // Update progress bars after products are rendered
        setTimeout(() => {
            updateAllProgressBars();
        }, 100);
    }

    // МИНИМАЛЬНАЯ аналитика - только возраст+пол+товар при заполнении формы
    const sendAnalytics = () => {
        // Отправляем только если есть все критичные данные
        if (!state.estimatedAge || !state.estimatedGender || !state.selectedKitId) {
            return; // Не отправляем если нет полных данных
        }

        const analyticsData = {
            product_id: state.selectedKitId,
            age: state.estimatedAge,
            gender: state.estimatedGender
        };

        // Отправляем данные на сервер
        fetch('analytics.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(analyticsData)
        }).catch(err => console.log('Analytics error:', err));
    };

    function setupAnalytics() {
        // Track UTM parameters
        const urlParams = new URLSearchParams(window.location.search);
        const utmFields = ['utm_source', 'utm_content', 'utm_term', 'utm_campaign', 'utm_medium', 'fbclid', 'gclid'];
        
        utmFields.forEach(field => {
            const value = urlParams.get(field);
            const input = document.getElementById(field);
            if (input && value) {
                input.value = value;
            }
        });

        // Generate UUID
        const uuidInput = document.getElementById('uuid');
        if (uuidInput) {
            uuidInput.value = state.sessionId;
        }
    }

    // Render products grid
    function renderProducts() {
        if (!productsGrid) return;

        productsGrid.innerHTML = window.products.map(product => `
            <div class="product-card fade-in-up" data-product-id="${product.id}">
                <img src="${product.mainImage}" alt="${product.name}" class="product-image" loading="lazy">
                <div class="flex-grow">
                    <h3 class="text-xl font-bold mb-2">${product.name}</h3>
                    <p class="text-gray-400 text-sm mb-3">${product.tagline}</p>
                    <p class="text-gray-300 mb-4 text-sm leading-relaxed">${window.utils.truncateText(product.shortDescription, 100)}</p>
                    
                    <div class="flex items-center gap-3 mb-4">
                        <span class="product-price">${product.price}</span>
                        <span class="product-original-price">${product.originalPrice}</span>
                    </div>

                    <div class="flex items-center gap-2 mb-4">
                        ${window.utils.renderStars(5)}
                        <span class="text-sm text-gray-400">(${product.reviews.length} recensioni)</span>
                    </div>
                    
                    <!-- Progress Bar for Remaining Kits -->
                    <div class="remaining-kits-container mb-4">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-sm text-gray-300">Rimangono solo</span>
                            <span class="remaining-count text-orange-400 font-bold text-lg" data-product-id="${product.id}">0</span>
                            <span class="text-sm text-gray-300">kit</span>
                        </div>
                        <div class="progress-bar-bg bg-gray-700 rounded-full h-3 overflow-hidden">
                            <div class="progress-bar-fill bg-gradient-to-r from-orange-500 to-red-500 h-full rounded-full transition-all duration-500 ease-out" 
                                 data-product-id="${product.id}" 
                                 style="width: 0%"></div>
                        </div>
                    </div>
                </div>
                
                <div class="space-y-2">
                    <button class="select-kit-btn w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg transition-colors duration-300" data-kit-id="${product.id}">
                        Seleziona e Inizia Test
                    </button>
                    <button class="view-details-btn w-full bg-gray-700 hover:bg-gray-600 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-300" data-product-id="${product.id}">
                        Vedi Dettagli
                    </button>
                </div>
            </div>
        `).join('');

        // Re-initialize Lucide icons
        lucide.createIcons();
        
        // Initialize remaining kits for all products
        initializeRemainingKits();
    }

    // Remaining Kits Management
    function initializeRemainingKits() {
        // Initialize random remaining counts for each product (30-100)
        window.products.forEach(product => {
            if (!state.remainingKits[product.id]) {
                state.remainingKits[product.id] = Math.floor(Math.random() * (100 - 30 + 1)) + 30;
            }
        });
        
        // Start the countdown timer
        startRemainingKitsCountdown();
        
        // Update all progress bars
        updateAllProgressBars();
    }
    
    function updateAllProgressBars() {
        window.products.forEach(product => {
            updateProgressBar(product.id);
        });
    }
    
    function updateProgressBar(productId) {
        const countElement = document.querySelector(`.remaining-count[data-product-id="${productId}"]`);
        const progressElement = document.querySelector(`.progress-bar-fill[data-product-id="${productId}"]`);
        const containerElement = document.querySelector(`.remaining-kits-container`).closest('.product-card[data-product-id="' + productId + '"]');
        
        if (countElement && progressElement) {
            const remaining = state.remainingKits[productId] || 0;
            const maxCount = 100; // Maximum possible count
            const percentage = (remaining / maxCount) * 100;
            
            countElement.textContent = remaining;
            progressElement.style.width = `${percentage}%`;
        }
    }
    
    function decreaseRemainingKit(productId) {
        if (state.remainingKits[productId] && state.remainingKits[productId] > 0) {
            state.remainingKits[productId]--;
            
            // Add visual effects
            addDecreaseEffects(productId);
            
            // Update progress bar
            updateProgressBar(productId);
        }
    }
    
    function addDecreaseEffects(productId) {
        const countElement = document.querySelector(`.remaining-count[data-product-id="${productId}"]`);
        const progressElement = document.querySelector(`.progress-bar-fill[data-product-id="${productId}"]`);
        const containerElement = document.querySelector(`.product-card[data-product-id="${productId}"] .remaining-kits-container`);
        
        if (countElement) {
            countElement.classList.add('decreasing');
            setTimeout(() => countElement.classList.remove('decreasing'), 600);
        }
        
        if (progressElement) {
            progressElement.classList.add('flashing');
            setTimeout(() => progressElement.classList.remove('flashing'), 800);
        }
        
        if (containerElement) {
            containerElement.classList.add('shaking');
            setTimeout(() => containerElement.classList.remove('shaking'), 600);
        }
    }
    
    function startRemainingKitsCountdown() {
        setInterval(() => {
            // Randomly select a product to decrease
            const randomProduct = window.products[Math.floor(Math.random() * window.products.length)];
            if (randomProduct && state.remainingKits[randomProduct.id] > 0) {
                decreaseRemainingKit(randomProduct.id);
            }
        }, Math.random() * (10000 - 3000) + 3000); // Random interval between 3-10 seconds
    }

    // Setup event listeners
    function setupEventListeners() {
        // Product selection
        document.addEventListener('click', (e) => {
            if (e.target.matches('.select-kit-btn') || e.target.closest('.select-kit-btn')) {
                const kitId = e.target.dataset.kitId || e.target.closest('.select-kit-btn').dataset.kitId;
                selectKit(kitId);
            }

            if (e.target.matches('.view-details-btn') || e.target.closest('.view-details-btn')) {
                const productId = e.target.dataset.productId || e.target.closest('.view-details-btn').dataset.productId;
                showProductModal(productId);
            }

            // Click on product card opens details (unless clicking on buttons)
            if (e.target.matches('.product-card') || e.target.closest('.product-card')) {
                const productCard = e.target.matches('.product-card') ? e.target : e.target.closest('.product-card');
                const productId = productCard.dataset.productId;
                
                // Don't open modal if clicking on buttons
                if (!e.target.matches('button') && !e.target.closest('button')) {
                    showProductModal(productId);
                }
            }

            if (e.target.matches('.quiz-option')) {
                selectQuizOption(e.target);
            }

            // Modal controls
            if (e.target.matches('#close-modal') || e.target.closest('#close-modal')) {
                closeProductModal();
            }

            // Lightbox controls
            if (e.target.matches('#close-lightbox') || e.target.closest('#close-lightbox')) {
                closeLightbox();
            }

            if (e.target.matches('#prev-lightbox') || e.target.closest('#prev-lightbox')) {
                navigateLightbox(-1);
            }

            if (e.target.matches('#next-lightbox') || e.target.closest('#next-lightbox')) {
                navigateLightbox(1);
            }

            // Image clicks for lightbox
            if (e.target.matches('.product-thumbnail') || e.target.matches('.review-photo')) {
                openLightbox(e.target.src, e.target.dataset.productId);
            }
        });

        // Form submission
        if (orderForm) {
            orderForm.addEventListener('submit', handleFormSubmission);
        }

        // Modal overlay clicks
        if (productModal) {
            productModal.addEventListener('click', (e) => {
                if (e.target === productModal) {
                    closeProductModal();
                }
            });
        }

        if (lightboxOverlay) {
            lightboxOverlay.addEventListener('click', (e) => {
                if (e.target === lightboxOverlay) {
                    closeLightbox();
                }
            });
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeProductModal();
                closeLightbox();
            }
            
            if (lightboxOverlay.style.opacity === '1') {
                if (e.key === 'ArrowLeft') navigateLightbox(-1);
                if (e.key === 'ArrowRight') navigateLightbox(1);
            }
        });
    }

    // Kit selection
    function selectKit(kitId) {
        state.selectedKitId = kitId;
        state.selectedKit = window.products.find(p => p.id === kitId);
        
        if (state.selectedKit) {
            // Закрыть модальное окно если оно открыто
            closeProductModal();
            
            showSection('quiz');
            startQuiz();
        }
    }

    // Section management
    function showSection(sectionName) {
        Object.keys(sections).forEach(key => {
            const section = sections[key];
            if (section) {
                if (key === sectionName) {
                    section.classList.remove('section-hidden');
                    section.classList.add('section-active');
                } else {
                    section.classList.remove('section-active');
                    section.classList.add('section-hidden');
                }
            }
        });
        state.currentSection = sectionName;
        
        // Скролл вверх при переключении секций (особенно важно для квиза на мобильных)
        if (sectionName === 'quiz' || sectionName === 'form') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    // Quiz functionality
    function startQuiz() {
        state.currentQuestionIndex = 0;
        state.quizAnswers = [];
        renderQuizQuestion();
    }

    function updateTotalQuestions() {
        if (totalQuestionsSpan) {
            totalQuestionsSpan.textContent = window.quizQuestions.length;
        }
    }

    function renderQuizQuestion() {
        if (!quizContent || state.currentQuestionIndex >= window.quizQuestions.length) {
            completeQuiz();
            return;
        }

        const question = window.quizQuestions[state.currentQuestionIndex];
        const progress = ((state.currentQuestionIndex + 1) / window.quizQuestions.length) * 100;

        // Update progress
        if (quizProgress) {
            quizProgress.style.width = `${progress}%`;
        }
        
        if (currentQuestionSpan) {
            currentQuestionSpan.textContent = state.currentQuestionIndex + 1;
        }

        // Render question
        quizContent.innerHTML = `
            <h3 class="text-xl font-bold mb-6 text-center">${question.question}</h3>
            <div class="space-y-3">
                ${question.options.map((option, index) => `
                    <button class="quiz-option" data-answer-index="${index}">
                        ${option}
                    </button>
                `).join('')}
            </div>
        `;
    }

    function selectQuizOption(button) {
        const answerIndex = parseInt(button.dataset.answerIndex);
        state.quizAnswers[state.currentQuestionIndex] = answerIndex;
        
        // Visual feedback
        button.style.backgroundColor = 'rgba(255, 107, 53, 0.3)';
        button.style.borderColor = '#ff6b35';
        
        // Move to next question after delay
        setTimeout(() => {
            state.currentQuestionIndex++;
            renderQuizQuestion();
        }, 500);
    }

    function completeQuiz() {
        analyzeQuizAnswers();
        displaySelectedKit();
        showSection('form');
    }

    function analyzeQuizAnswers() {
        if (state.quizAnswers.length < window.quizQuestions.length) return;
        
        const answers = state.quizAnswers;
        
        // Age (question 4, index 3)
        const ageRanges = ["18-24", "25-34", "35-44", "45-54", "55+"];
        state.estimatedAge = ageRanges[answers[3]] || "unknown";
        
        // Gender (question 5, index 4)
        const genders = ["female", "male", "non-binary", "prefer_not_to_say"];
        state.estimatedGender = genders[answers[4]] || "unknown";
        
        // Relationship status (question 6, index 5)
        const relationshipStatuses = ["single", "in_relationship", "married", "complicated", "prefer_not_to_say"];
        state.relationshipStatus = relationshipStatuses[answers[5]] || "unknown";
        
        // Purchase frequency (question 7, index 6)
        const spendingLevels = ["never_bought", "under_20", "20_to_50", "50_to_100", "over_100"];
        state.purchaseFrequency = spendingLevels[answers[6]] || "unknown";
        
        // Preference profile
        const preferenceScore = answers[0] + answers[1] + answers[2];
        if (preferenceScore <= 3) {
            state.preferenceProfile = "conservative";
        } else if (preferenceScore <= 6) {
            state.preferenceProfile = "moderate";
        } else if (preferenceScore <= 9) {
            state.preferenceProfile = "adventurous";
        } else {
            state.preferenceProfile = "bold";
        }
    }

    function displaySelectedKit() {
        if (!selectedKitDisplay || !state.selectedKit) return;

        selectedKitDisplay.innerHTML = `
            <div class="flex items-center space-x-4">
                <img src="${state.selectedKit.mainImage}" alt="${state.selectedKit.name}" class="w-16 h-16 object-cover rounded-lg" loading="lazy">
                <div class="flex-grow">
                    <h3 class="font-bold text-lg">${state.selectedKit.name}</h3>
                    <p class="text-gray-400 text-sm">${state.selectedKit.tagline}</p>
                    <div class="flex items-center gap-2 mt-1">
                        <span class="text-orange-500 font-bold">${state.selectedKit.price}</span>
                        <span class="text-gray-500 line-through text-sm">${state.selectedKit.originalPrice}</span>
                    </div>
                </div>
            </div>
        `;
        
        // Заполняем скрытые поля формы
        const sub4Input = document.getElementById('sub4');
        const sub5Input = document.getElementById('sub5');
        
        if (sub4Input) {
            sub4Input.value = state.selectedKit.name;
        }
        
        if (sub5Input) {
            sub5Input.value = location.origin + '/lander/flowred/' + state.selectedKit.mainImage;
        }
    }

    // Form handling
    function handleFormSubmission(e) {
        e.preventDefault();
        
        // Submit form normally (will redirect to success page)
        e.target.submit();
    }

    // Product modal
    function showProductModal(productId) {
        const product = window.products.find(p => p.id === productId);
        if (!product || !productModal) return;

        const modalTitle = document.getElementById('modal-title');
        const modalContent = document.getElementById('modal-content');

        if (modalTitle) {
            modalTitle.textContent = product.name;
        }

        if (modalContent) {
            modalContent.innerHTML = `
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-20">
                    <div>
                        <img src="${product.mainImage}" alt="${product.name}" class="w-full h-64 object-cover rounded-lg mb-4" loading="lazy">
                        <div class="grid grid-cols-4 gap-2">
                            ${product.thumbnails.slice(0, 4).map(thumb => `
                                <img src="${thumb}" alt="Thumbnail" class="product-thumbnail w-full h-16 object-cover rounded cursor-pointer hover:opacity-80 transition-opacity" data-product-id="${product.id}" loading="lazy">
                            `).join('')}
                        </div>
                    </div>
                    <div>
                        <p class="text-orange-500 text-sm font-medium mb-2">${product.tagline}</p>
                        <div class="flex items-center gap-3 mb-4">
                            <span class="text-3xl font-bold text-orange-500">${product.price}</span>
                            <span class="text-gray-400 line-through text-xl">${product.originalPrice}</span>
                        </div>
                        <p class="text-gray-300 mb-6">${product.description}</p>
                        
                        <div class="mb-6">
                            <h4 class="font-bold mb-3">Contenuto del Kit:</h4>
                            <ul class="space-y-2">
                                ${product.details.map(detail => `
                                    <li class="flex items-start space-x-2">
                                        <i data-lucide="check" class="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0"></i>
                                        <span class="text-sm text-gray-300">${detail}</span>
                                    </li>
                                `).join('')}
                            </ul>
                        </div>

                        <div class="mb-6">
                            <h4 class="font-bold mb-3">Recensioni Clienti:</h4>
                            <div class="space-y-3">
                                ${product.reviews.slice(0, 3).map(review => `
                                    <div class="bg-gray-700/50 p-3 rounded-lg flex items-center space-x-3">
                                        ${review.photo ? `<img src="${review.photo}" alt="Foto recensione" class="w-12 h-12 object-cover rounded flex-shrink-0" loading="lazy">` : ''}
                                        <div class="flex-grow">
                                            <div class="flex items-center justify-between mb-2">
                                                <span class="font-medium text-sm">${review.name}</span>
                                                <div class="flex">${window.utils.renderStars(review.rating)}</div>
                                            </div>
                                            <p class="text-xs text-gray-400 italic">"${review.text}"</p>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Закрепленная кнопка внизу -->
                <div class="sticky bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-600 p-4 mt-6">
                    <button class="select-kit-btn w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-4 px-6 rounded-lg transition-colors duration-300 shadow-lg" data-kit-id="${product.id}">
                        Seleziona Questo Kit
                    </button>
                </div>
            `;
        }

        productModal.style.opacity = '1';
        productModal.style.pointerEvents = 'auto';
        
        // Re-initialize Lucide icons
        lucide.createIcons();
    }

    function closeProductModal() {
        if (productModal) {
            productModal.style.opacity = '0';
            productModal.style.pointerEvents = 'none';
        }
    }

    // Touch/swipe handling for lightbox
    let touchStartX = 0;
    let touchEndX = 0;

    function handleSwipe() {
        if (!state.lightboxImages || state.lightboxImages.length === 0) {
            return;
        }
        
        const swipeThreshold = 50;
        const swipeDistance = touchEndX - touchStartX;
        
        if (Math.abs(swipeDistance) > swipeThreshold) {
            if (swipeDistance > 0) {
                // Swipe right - previous image
                navigateLightbox(-1);
            } else {
                // Swipe left - next image
                navigateLightbox(1);
            }
        }
    }

    // Lightbox functionality
    function openLightbox(imageSrc, productId) {
        const product = window.products.find(p => p.id === productId);
        
        // Всегда начинаем с текущего изображения, которое кликнул пользователь
        if (product && product.thumbnails && product.thumbnails.length > 0) {
            // Создаем массив, начиная с кликнутого изображения
            state.lightboxImages = [imageSrc, ...product.thumbnails.filter(img => img !== imageSrc)];
            state.currentLightboxIndex = 0; // Всегда начинаем с первого (кликнутого) изображения
        } else {
            // Если нет thumbnails, используем только текущее изображение
            state.lightboxImages = [imageSrc];
            state.currentLightboxIndex = 0;
        }

        updateLightboxImage();
        
        if (lightboxOverlay) {
            lightboxOverlay.style.opacity = '1';
            lightboxOverlay.style.pointerEvents = 'auto';
            
            // Add touch event listeners for swipe
            const lightboxImage = document.getElementById('lightbox-image');
            if (lightboxImage) {
                lightboxImage.addEventListener('touchstart', (e) => {
                    touchStartX = e.changedTouches[0].screenX;
                }, { passive: true });
                
                lightboxImage.addEventListener('touchend', (e) => {
                    touchEndX = e.changedTouches[0].screenX;
                    handleSwipe();
                }, { passive: true });
            }
        }
    }

    function closeLightbox() {
        if (lightboxOverlay) {
            lightboxOverlay.style.opacity = '0';
            lightboxOverlay.style.pointerEvents = 'none';
            
            // Очистить изображение при закрытии
            const lightboxImage = document.getElementById('lightbox-image');
            if (lightboxImage) {
                lightboxImage.src = '';
                lightboxImage.alt = 'Immagine ingrandita';
            }
            
            // Сбросить состояние lightbox
            state.lightboxImages = [];
            state.currentLightboxIndex = 0;
        }
    }

    function navigateLightbox(direction) {
        if (!state.lightboxImages || state.lightboxImages.length === 0) {
            return;
        }
        
        state.currentLightboxIndex += direction;
        
        if (state.currentLightboxIndex < 0) {
            state.currentLightboxIndex = state.lightboxImages.length - 1;
        } else if (state.currentLightboxIndex >= state.lightboxImages.length) {
            state.currentLightboxIndex = 0;
        }
        
        updateLightboxImage();
    }

    function updateLightboxImage() {
        const lightboxImage = document.getElementById('lightbox-image');
        if (lightboxImage && state.lightboxImages && state.lightboxImages.length > 0) {
            const currentImage = state.lightboxImages[state.currentLightboxIndex];
            if (currentImage) {
                lightboxImage.src = currentImage;
                lightboxImage.alt = `Immagine ${state.currentLightboxIndex + 1} di ${state.lightboxImages.length}`;
            }
        }
    }

    // Review simulation (keeping original functionality)
    function simulateNewReview(productId) {
        const product = window.products.find(p => p.id === productId);
        if (!product) return;

        const fakeReviews = [
            { name: "Cliente Verificato", rating: 5, text: "Prodotto eccellente, consegna veloce!", photo: null },
            { name: "Utente Soddisfatto", rating: 4, text: "Buona qualità, lo consiglio.", photo: null },
            { name: "Tester Esperto", rating: 5, text: "Superato le aspettative, molto soddisfatto.", photo: null }
        ];

        const randomReview = fakeReviews[Math.floor(Math.random() * fakeReviews.length)];
        
        // Store in localStorage to persist
        const storedReviews = JSON.parse(localStorage.getItem(`reviews-product-${productId}`) || '[]');
        storedReviews.push(randomReview);
        localStorage.setItem(`reviews-product-${productId}`, JSON.stringify(storedReviews));
        
        // Re-render products to show new review count
        renderProducts();
    }

    // Photo Slider functionality
    function initializePhotoSlider() {
        const slider = document.getElementById('photo-slider');
        const dotsContainer = document.getElementById('slider-dots');
        const prevBtn = document.getElementById('slider-prev');
        const nextBtn = document.getElementById('slider-next');
        
        if (!slider || !dotsContainer) {
            // Retry if elements not found yet
            setTimeout(initializePhotoSlider, 100);
            return;
        }
        
        const slides = slider.querySelectorAll('.photo-slide');
        slideCount = slides.length;
        
        if (slideCount === 0) {
            return;
        }
        
        // Create dots
        dotsContainer.innerHTML = '';
        for (let i = 0; i < slideCount; i++) {
            const dot = document.createElement('div');
            dot.className = `slider-dot ${i === 0 ? 'active' : ''}`;
            dot.addEventListener('click', () => {
                goToSlide(i);
            });
            dotsContainer.appendChild(dot);
        }
        
        // Navigation buttons
        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.preventDefault();
                previousSlide();
                resetAutoSlide();
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.preventDefault();
                nextSlide();
                resetAutoSlide();
            });
        }
        
        // Touch/swipe support
        slider.addEventListener('touchstart', (e) => {
            sliderTouchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        
        slider.addEventListener('touchend', (e) => {
            sliderTouchEndX = e.changedTouches[0].screenX;
            handleSliderSwipe();
            resetAutoSlide();
        }, { passive: true });
        
        // Auto-slide every 4 seconds
        startAutoSlide();
        
        // Pause auto-slide on hover (desktop only)
        slider.addEventListener('mouseenter', () => {
            clearInterval(autoSlideInterval);
        });
        
        slider.addEventListener('mouseleave', () => {
            startAutoSlide();
        });
        
        // Initialize lucide icons for slider buttons
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    function goToSlide(index) {
        const slider = document.getElementById('photo-slider');
        const dots = document.querySelectorAll('.slider-dot');
        
        if (!slider) return;
        
        currentSlide = index;
        slider.style.transform = `translateX(-${currentSlide * 100}%)`;
        
        // Update dots
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === currentSlide);
        });
    }

    function nextSlide() {
        currentSlide = (currentSlide + 1) % slideCount;
        goToSlide(currentSlide);
    }

    function previousSlide() {
        currentSlide = (currentSlide - 1 + slideCount) % slideCount;
        goToSlide(currentSlide);
    }

    function handleSliderSwipe() {
        const swipeThreshold = 50;
        const swipeDistance = sliderTouchEndX - sliderTouchStartX;
        
        if (Math.abs(swipeDistance) > swipeThreshold) {
            if (swipeDistance > 0) {
                previousSlide();
            } else {
                nextSlide();
            }
        }
    }

    function startAutoSlide() {
        autoSlideInterval = setInterval(() => {
            nextSlide();
        }, 4000);
    }

    function resetAutoSlide() {
        clearInterval(autoSlideInterval);
        startAutoSlide();
    }

    // Initialize photo slider
    function initSlider() {
        // Wait for DOM to be fully loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initializePhotoSlider);
        } else {
            initializePhotoSlider();
        }
    }

    // Expose functions for external use
    window.TestLab = {
        selectKit,
        showSection,
        simulateNewReview,
        state
    };
});

