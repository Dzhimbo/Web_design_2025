// ждем пока все прогрузится
document.addEventListener('DOMContentLoaded', () => {

    const EMAILJS_PUBLIC_KEY = "RY-vQfEktwMmTMYQH";
    const EMAILJS_SERVICE_ID = "service_pw6x23o";
    const EMAILJS_TEMPLATE_ID = "template_7q26aqc"


    const firebaseConfig = {
      apiKey: "AIzaSyCZPh5r490EJDlkUl7moMuJBLOYACpUBOA",
      authDomain: "bladebarbershop-5e469.firebaseapp.com",
      projectId: "bladebarbershop-5e469",
      storageBucket: "bladebarbershop-5e469.firebasestorage.app",
      messagingSenderId: "113916338494",
      appId: "1:113916338494:web:911efc237180bf80500c6f",
      measurementId: "G-6LPVE7GMFF"
    };


    emailjs.init(EMAILJS_PUBLIC_KEY);

    const { initializeApp, getFirestore, collection, addDoc, query, where, getDocs } = window.firebaseImports;

    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    // маска для телефона
    const phoneInput = document.getElementById('phone');

    // делает красивый формат номера
    function formatPhoneNumber(value) {

        // выкидываем всё кроме цифр
        let cleaned = ('' + value).replace(/\D/g, '');
        let match = cleaned.match(/^(\d{1})(\d{3})(\d{3})(\d{2})(\d{2})$/);

        // если цифр набралось нормально, ставим скобки и тире
        if (match) {
            return '+' + match[1] + ' (' + match[2] + ') ' + match[3] + '-' + match[4] + '-' + match[5];
        }
        return value;
    }

    // следим за вводом
    phoneInput.addEventListener('input', function(e) {
        e.target.value = formatPhoneNumber(e.target.value);
    });

    // чтоб сразу было понятно с чего начинать приклеим 7
    phoneInput.value = '+7';

    // блокируем прошедшие даты в календаре
    const dateInput = document.getElementById('date');
    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);


    // тут считаем общую сумму
    const checkboxes = document.querySelectorAll('.checkbox-wrapper input[type="checkbox"]');
    const totalPriceElement = document.getElementById('totalPrice');

    function calculateTotal() {
        let total = 0;

        checkboxes.forEach(box => {
            // если галка стоит - плюсуем
            if (box.checked) {
                total += parseInt(box.value);
            }
        });

        // пишем сумму
        totalPriceElement.innerText = total;

        // дергаем анимацию
        totalPriceElement.style.transform = "scale(1.2)";
        setTimeout(() => totalPriceElement.style.transform = "scale(1)", 200);
    }

    // запускаем один раз при старте
    calculateTotal();

    // если кликнули по чекбоксу - пересчитываем
    checkboxes.forEach(box => {
        box.addEventListener('change', calculateTotal);
    });


    // обработка кнопки записаться
    const form = document.getElementById('bookingForm');
    const modal = document.getElementById('modal');
    const closeModalBtn = document.getElementById('closeModal');

    form.addEventListener('submit', async function(event) {
        // чтоб страница не перезагружалась
        event.preventDefault();

        const btn = form.querySelector('.submit-btn');
        const originalText = btn.innerText;

        // проверяем выбрали ли хоть что-то
        let selectedServices = [];
        checkboxes.forEach(box => {
            if (box.checked) {
                selectedServices.push(box.getAttribute('data-name'));
            }
        });

        // если ничего не выбрали или сумма ноль - ругаемся
        if (selectedServices.length === 0 || totalPriceElement.innerText === '0') {
            alert('Выберите услугу, мы же не воздух стричь будем');
            return;
        }

        // собираем все данные в кучу
        const formData = {
            name: document.getElementById('name').value,
            phone: document.getElementById('phone').value,
            date: document.getElementById('date').value,
            time: document.getElementById('time').value,
            services: selectedServices.join(', '),
            price: totalPriceElement.innerText,
            createdAt: new Date().toISOString()
        };


    try {
                btn.innerText = 'Проверка времени...';
                btn.disabled = true;

                // проверка в облако firebase
                // ищем в коллекции bookings записи, где дата и время совпадают с выбранными
                const q = query(
                    collection(db, "bookings"),
                    where("date", "==", formData.date),
                    where("time", "==", formData.time)
                );

                const querySnapshot = await getDocs(q);

                if (!querySnapshot.empty) {
                    // если нашли запись - значит занято
                    alert(`Упс! Время ${formData.time} на ${formData.date} уже занято другим клиентом. Пожалуйста, выберите другое время.`);
                    btn.innerText = originalText;
                    btn.disabled = false;
                    return; // остановочка
                }

                // если свободно -> сохраняем в облако
                btn.innerText = 'Запись...';

                await addDoc(collection(db, "bookings"), formData);
                console.log("Запись сохранена в базу данных");

                // отправили письмо
                const emailParams = {
                    name: formData.name,
                    phone: formData.phone,
                    date: formData.date,
                    time: formData.time,
                    services: formData.services,
                    price: formData.price
                };

                await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, emailParams);
                console.log("Письмо отправлено");

                // успешно
                document.getElementById('modalDate').innerText = formData.date;
                document.getElementById('modalTime').innerText = formData.time;
                modal.classList.remove('hidden');

                form.reset();
                calculateTotal();
                phoneInput.value = '+7';

            } catch (error) {
                console.error("Ошибка:", error);
                alert("Произошла ошибка при записи. Попробуйте еще раз или позвоните нам.");
            } finally {
                btn.innerText = originalText;
                btn.disabled = false;
            }
    });

    // закрывашка модалки
    closeModalBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    // если ткнуть мимо окна - тоже закроется
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});