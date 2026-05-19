// Блок 1. Глобальные переменные и начальная настройка
var bounding_box_colors = {};
// Словарь для хранения цвета рамки каждого класса объекта.

var user_confidence = 0.6;
// Пользовательский порог уверенности: объекты с confidence ниже этого значения не отображаются.

var color_choices = [
  "#C7FC00", "#FF00FF", "#8622FF", "#FE0056",
  "#00FFCE", "#FF8000", "#00B7EB", "#FFFF00",
  "#0E7AFE", "#FFABAB", "#0000FF", "#CCCCCC",
];
// Набор доступных цветов для рамок.

var canvas_painted = false;
// Флаг показывает, был ли canvas уже позиционирован поверх видео.

var canvas = document.getElementById("video_canvas");
var ctx = canvas.getContext("2d");
// Получение canvas и его 2D-контекста для рисования.

const inferEngine = new inferencejs.InferenceEngine();
// Создание объекта движка распознавания Roboflow.

var modelWorkerId = null;
// Переменная для хранения идентификатора worker модели.


// Блок 2. Основной цикл обработки кадров
function detectFrame() {
  // Функция отвечает за покадровое распознавание объектов.

  if (!modelWorkerId) return requestAnimationFrame(detectFrame);
  // Пока worker модели не создан, цикл просто ожидает следующего кадра.

  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video)).then(function(predictions) {
    // infer() запускает распознавание на текущем кадре видео.
    // CVImage преобразует кадр из video в формат, пригодный для модели.

    if (!canvas_painted) {
      // Блок 2.1. Первичная подготовка canvas при первом предсказании
      var video_start = document.getElementById("video1");

      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";
      // Canvas позиционируется поверх видеопотока.

      video_start.style.display = "block";
      canvas.style.display = "absolute";
      canvas_painted = true;
      // После первой инициализации повторная настройка уже не нужна.

      var loading = document.getElementById("loading");
      loading.style.display = "none";
      // Скрывается надпись Loading..., когда модель и поток готовы.
    }

    requestAnimationFrame(detectFrame);
    // Планируется обработка следующего кадра.

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Очистка canvas перед новой отрисовкой результатов.

    if (video) {
      drawBoundingBoxes(predictions, ctx);
      // Вызов функции отрисовки рамок и подписей.
    }
  });
}


// Блок 3. Отрисовка результатов распознавания
function drawBoundingBoxes(predictions, ctx) {
  // Функция перебирает все найденные объекты и рисует рамки на canvas.

  for (var i = 0; i < predictions.length; i++) {
    var confidence = predictions[i].confidence;
    // Извлекается значение уверенности для текущего предсказания.

    console.log(user_confidence);
    // Отладочный вывод текущего порога confidence.

    if (confidence < user_confidence) {
      continue;
      // Если уверенность ниже пользовательского порога, объект не отображается.
    }

    if (predictions[i].class in bounding_box_colors) {
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
      // Если цвет для данного класса уже сохранён, используется он.
    } else {
      var color = color_choices[Math.floor(Math.random() * color_choices.length)];
      // Случайным образом выбирается новый цвет рамки.

      ctx.strokeStyle = color;
      color_choices.splice(color_choices.indexOf(color), 1);
      // Выбранный цвет удаляется из списка, чтобы не повторяться.

      bounding_box_colors[predictions[i].class] = color;
      // Цвет закрепляется за конкретным классом объектов.
    }

    var prediction = predictions[i];
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    var width = prediction.bbox.width;
    var height = prediction.bbox.height;
    // Координаты bbox переводятся из центра прямоугольника в левый верхний угол.

    ctx.rect(x, y, width, height);
    // Формируется контур прямоугольной рамки.

    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();
    // Рамка остаётся прозрачной внутри.

    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);
    // Рисуется видимая граница рамки.

    ctx.font = "25px Arial";
    ctx.fillText(prediction.class + " " + Math.round(confidence * 100) + "%", x, y - 10);
    // Над рамкой выводятся название класса и процент уверенности.
  }
}


// Блок 4. Работа с веб-камерой и запуск модели
function webcamInference() {
  // Функция запрашивает доступ к камере, создаёт video и запускает worker модели.

  var loading = document.getElementById("loading");
  loading.style.display = "block";
  // Показывается индикатор загрузки.

  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    // getUserMedia() запрашивает видеопоток с камеры устройства.

    .then(function(stream) {
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";
      // Создаётся HTMLVideoElement и связывается с потоком камеры.

      video.style.display = "none";
      // Пока поток не подготовлен, видео скрыто.

      video.setAttribute("playsinline", "");
      // Атрибут нужен для корректного воспроизведения на мобильных устройствах.

      document.getElementById("video_canvas").after(video);
      // Видео вставляется в DOM рядом с canvas.

      video.onloadedmetadata = function() {
        video.play();
        // После загрузки метаданных запускается воспроизведение потока.
      }

      video.onplay = function() {
        // Блок 4.1. Синхронизация размеров video и canvas
        height = video.videoHeight;
        width = video.videoWidth;
        // Получаются реальные размеры видеопотока.

        video.width = width;
        video.height = height;
        video.style.width = 640 + "px";
        video.style.height = 480 + "px";
        // Настраиваются размеры HTML-элемента video.

        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;
        // Canvas подгоняется под размеры видео.

        document.getElementById("video_canvas").style.display = "block";
        // Canvas становится видимым после подготовки видеопотока.
      };

      ctx.scale(1, 1);
      // Масштабирование не изменяется, сохраняется стандартный масштаб.

      inferEngine.startWorker(
        MODEL_NAME,
        MODEL_VERSION,
        publishable_key,
        [{ scoreThreshold: CONFIDENCE_THRESHOLD }]
      )
      // startWorker() загружает модель Roboflow и запускает фоновый worker для инференса.

      .then((id) => {
        modelWorkerId = id;
        // Сохраняется идентификатор worker модели.

        detectFrame();
        // После успешного запуска модели начинается цикл распознавания кадров.
      });
    })
    .catch(function(err) {
      console.log(err);
      // Если доступ к камере не получен или модель не запустилась, ошибка выводится в консоль.
    });
}


// Блок 5. Изменение пользовательского порога confidence
function changeConfidence () {
  user_confidence = document.getElementById("confidence").value / 100;
  // Значение со слайдера переводится из процентов в число от 0 до 1.
}


// Блок 6. Инициализация обработчиков и запуск приложения
document.getElementById("confidence").addEventListener("input", changeConfidence);
// addEventListener() отслеживает движение ползунка и обновляет порог уверенности.

webcamInference();
// При загрузке script.js автоматически запускается работа с камерой и моделью.