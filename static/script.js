// To display predictions, this app has:
// 1. A video that shows a feed from the user's webcam
// 2. A canvas that appears over the video and shows predictions
// When the page loads, a user is asked to give webcam permission.
// After this happens, the model initializes and starts to make predictions
// On the first prediction, an initialiation step happens in detectFrame()
// to prepare the canvas on which predictions are displayed.

// Словарь, в котором запоминается цвет рамки для каждого класса объекта
var bounding_box_colors = {};

var user_confidence = 0.6;
// Минимальная уверенность, начиная с которой предсказание будет отображаться

// Список возможных цветов рамок; по одному цвету на каждый класс
var color_choices = [
  "#C7FC00",
  "#FF00FF",
  "#8622FF",
  "#FE0056",
  "#00FFCE",
  "#FF8000",
  "#00B7EB",
  "#FFFF00",
  "#0E7AFE",
  "#FFABAB",
  "#0000FF",
  "#CCCCCC",
];

var canvas_painted = false;
// Флаг: уже ли «привязали» canvas к положению видео

var canvas = document.getElementById("video_canvas");
// Получаем canvas, на котором будем рисовать рамки

var ctx = canvas.getContext("2d");
// Контекст рисования 2D для canvas

const inferEngine = new inferencejs.InferenceEngine();
// Создаём объект движка Roboflow Inference

var modelWorkerId = null;
// Идентификатор воркера модели; появится после инициализации


function detectFrame() {
  // Основной цикл обработки кадров:
  // • ждём инициализации модели,
  // • отправляем текущий кадр в модель,
  // • рисуем рамки на canvas

  if (!modelWorkerId) return requestAnimationFrame(detectFrame);
  // Если модель ещё не готова, ждём следующий кадр

  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {
    // Отправляем текущее изображение с видео в модель и получаем массив предсказаний

    if (!canvas_painted) {
      // Первый запуск: выставляем позицию canvas поверх видео и прячем индикатор загрузки

      var video_start = document.getElementById("video1");

      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";
      video_start.style.display = "block";
      canvas.style.display = "absolute";
      canvas_painted = true;

      var loading = document.getElementById("loading");
      loading.style.display = "none";
      // Прячем текст «Loading...», когда поток и canvas готовы
    }

    requestAnimationFrame(detectFrame);
    // Планируем обработку следующего кадра

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Очищаем canvas перед отрисовкой новых рамок

    if (video) {
      drawBoundingBoxes(predictions, ctx)
      // Отрисовываем рамки вокруг найденных объектов
    }
  });
}

function drawBoundingBoxes(predictions, ctx) {
  // Проходим по всем предсказаниям модели и рисуем рамки и подписи

  for (var i = 0; i < predictions.length; i++) {
    var confidence = predictions[i].confidence;
    // Достаём confidence для текущего объекта

    console.log(user_confidence)
    // Выводим текущий порог уверенности в консоль (для отладки)

    if (confidence < user_confidence) {
      continue
      // Пропускаем объекты, уверенность по которым ниже выбранного пользователем порога
    }

    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
      // Если для этого класса уже выбран цвет, используем его
    } else {
      var color =
        color_choices[Math.floor(Math.random() * color_choices.length)];
      // Берём случайный цвет из доступного списка

      ctx.strokeStyle = color;
      // Задаём этот цвет для линии рамки

      color_choices.splice(color_choices.indexOf(color), 1);
      // Удаляем цвет из списка, чтобы он не повторялся для другого класса

      bounding_box_colors[predictions[i].class] = color;
      // Запоминаем выбранный цвет за конкретным классом объекта
    }

    var prediction = predictions[i];
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    var width = prediction.bbox.width;
    var height = prediction.bbox.height;
    // Перевод центра bbox в координаты левого верхнего угла

    ctx.rect(x, y, width, height);
    // Рисуем прямоугольник рамки

    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();
    // Не заливаем рамку, остаётся прозрачной

    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);
    // Обводим рамку выбранным цветом нужной толщины

    ctx.font = "25px Arial";
    ctx.fillText(prediction.class + " " + Math.round(confidence * 100) + "%", x, y - 10);
    // Подписываем класс и процент уверенности над рамкой
  }
}

function webcamInference() {
  // Запрашиваем доступ к вебкамере, создаём <video>, запускаем поток и модель

  var loading = document.getElementById("loading");
  loading.style.display = "block";
  // Показываем текст «Loading...», пока всё инициализируется

  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    // Просим доступ к камере (обычно задней, если есть)

    .then(function(stream) {
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";
      // Создаём элемент <video> и привязываем к нему поток с камеры

      video.style.display = "none";
      // Сначала прячем видео, пока оно не готово

      video.setAttribute("playsinline", "");
      // Атрибут для корректного отображения видео в мобильных браузерах

      document.getElementById("video_canvas").after(video);
      // Вставляем <video> в DOM сразу после canvas

      video.onloadedmetadata = function() {
        video.play();
        // Когда доступны метаданные, запускаем воспроизведение
      }

      video.onplay = function() {
        // При старте воспроизведения устанавливаем размеры видео и canvas

        height = video.videoHeight;
        width = video.videoWidth;

        // Устанавливаем размеры видео
        video.width = width;
        video.height = height;
        video.style.width = 640 + "px";
        video.style.height = 480 + "px";

        // Подгоняем canvas под такие же визуальные размеры
        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;

        document.getElementById("video_canvas").style.display = "block";
        // Показываем canvas, когда поток полностью готов
      };

      ctx.scale(1, 1);
      // Масштаб контекста оставляем единичным (без доп. масштабирования)

      inferEngine.startWorker(MODEL_NAME, MODEL_VERSION, publishable_key, [{ scoreThreshold: CONFIDENCE_THRESHOLD }])
        // Запускаем воркер с моделью Roboflow с заданным порогом scoreThreshold

        .then((id) => {
          modelWorkerId = id;
          // Запоминаем id воркера модели

          detectFrame();
          // Стартуем цикл обработки кадров
        });
    })
    .catch(function(err) {
      console.log(err);
      // В случае ошибки доступа к камере или инициализации выводим её в консоль
    });
}

function changeConfidence () {
  // Обновляем порог уверенности, когда пользователь двигает слайдер
  user_confidence = document.getElementById("confidence").value / 100;
}

document.getElementById("confidence").addEventListener("input", changeConfidence);
// Вешаем обработчик на изменение значения слайдера Confidence

webcamInference();
// При загрузке скрипта сразу запускаем процесс работы с вебкамерой и моделью