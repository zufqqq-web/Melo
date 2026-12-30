export const email = "victus050@gmail.com";
export const contents = (t, repo = "https://github.com/zufqqq-web/Melo") => ({
  terms: {
    intro: t(
      "Эти условия касаются сайта Melo и веб-демо. Для кода плеера действует отдельная лицензия.",
      "These terms cover the Melo website and web demo. The player’s code has a separate license.",
    ),
    sections: [
      [
        "overview",
        t("Сайт и веб-демо", "Website and web demo"),
        t(
          "Здесь можно познакомиться с Melo, попробовать воспроизведение и работу с текстами в браузере, а также перейти к загрузке плеера для Windows. Аккаунт Melo для этого не нужен.",
          "Use this site to explore Melo, try playback and lyrics in your browser, or download the Windows player. You don’t need a Melo account.",
        ),
      ],
      [
        "media",
        t("Музыка и права на материалы", "Music and content rights"),
        t(
          "Открывайте файлы, которыми вы вправе пользоваться. Вы сохраняете права на свои материалы. Выбор файла в демо не передаёт Melo права на него. Перед публикацией текстов, обложек или карточек Wrapped убедитесь, что можете делиться их содержимым.",
          "Only open files you have the right to use. You retain your rights to your content. Selecting a file in the demo does not transfer those rights to Melo. Before sharing lyrics, artwork or Wrapped cards, check that you have permission to share their contents.",
        ),
      ],
      [
        "acceptable-use",
        t("Допустимое использование", "Acceptable use"),
        t(
          "Не нарушайте работу сайта, не пытайтесь получить доступ к чужим данным и не используйте демо для распространения вредоносных файлов. При использовании сторонних сервисов соблюдайте их условия.",
          "Do not disrupt the site, try to access other people’s data or use the demo to distribute malicious files. Follow the terms of any third-party services you use.",
        ),
      ],
      [
        "saving",
        t("Сохранение работы", "Saving your work"),
        t(
          "Очередь и правки демо временные. Сохраните важные изменения отдельно до закрытия страницы. Перед обновлением приложения или переносом медиатеки рекомендуем сделать резервную копию.",
          "The demo queue and edits are temporary. Keep a separate copy of important changes before leaving the page. Back up your library before updating the app or moving your collection.",
        ),
      ],
      [
        "services",
        t("Плеер и сторонние сервисы", "Player and third-party services"),
        t(
          "Загрузки доступны через GitHub, поиск текстов использует LRCLIB. Доступность и содержание этих сервисов зависят от их владельцев. Условия сайта не ограничивают права, предоставленные лицензией кода плеера.",
          "Downloads are provided through GitHub and lyrics searches use LRCLIB. Their operators control their availability and content. These website terms do not restrict the rights granted by the player’s software license.",
        ),
      ],
      [
        "availability",
        t("Доступность и изменения", "Availability and changes"),
        t(
          "Сайт и демо предоставляются в текущем виде. Мы не гарантируем бесперебойную работу или совместимость со всеми браузерами. Обязательные права пользователей, предусмотренные применимым законом, сохраняются. При изменении условий мы обновим текст и дату на этой странице.",
          "The website and demo are provided as available. We cannot guarantee uninterrupted access or compatibility with every browser. Mandatory rights under applicable law remain unaffected. When these terms change, we’ll update this page and its revision date.",
        ),
      ],
    ],
  },
  privacy: {
    intro: t(
      "Музыка воспроизводится на вашем устройстве. Ниже описано, что остаётся на нём и когда Melo обращается к другим сервисам.",
      "Your music plays on your device. Here’s what stays there and when Melo contacts other services.",
    ),
    sections: [
      [
        "hosting",
        t("Посещение сайта", "Visiting the website"),
        t(
          "Чтобы показать страницу, хостинг получает IP-адрес и технические сведения запроса, включая адрес страницы и тип браузера. Хостинг может вести журналы доступа и безопасности. Срок их хранения зависит от поставщика хостинга. В коде сайта Melo нет рекламных трекеров и сторонней аналитики.",
          "To serve a page, the hosting provider receives your IP address and technical request details, including the requested page and browser type. The host may keep access and security logs. Retention depends on the provider. Melo’s website code contains no advertising trackers or third-party analytics.",
        ),
      ],
      [
        "demo",
        t("Язык и веб-демо", "Language and web demo"),
        t(
          "Браузер запоминает выбранный язык в локальном хранилище под ключом melo.site.language. Очистите данные сайта, чтобы сбросить выбор. Аудио, обложки, LRC, очередь и правки демо обрабатываются в браузере. Melo не загружает эти файлы на сервер. Закрытие страницы очищает очередь и несохранённые правки.",
          "Your browser remembers the selected language in local storage under melo.site.language. Clear site data to reset this preference. Demo audio, artwork, LRC files, queue and edits are handled in the browser. Melo does not upload these files to a server. Closing the page clears the queue and unsaved edits.",
        ),
      ],
      [
        "lyrics",
        t("Поиск текстов в LRCLIB", "Lyrics searches on LRCLIB"),
        t(
          "В демо поиск по вашему запросу отправляет LRCLIB название и исполнителя или ID записи. В плеере Windows при открытии текста без локального или сохранённого варианта поиск может начаться автоматически. Помимо названия и исполнителя, запрос может содержать альбом и длительность трека. Для локального просмотра можно добавить свой LRC.",
          "In the demo, submitting a search sends LRCLIB a title and artist or a record ID. In the Windows player, opening the lyrics view without local or saved lyrics can trigger an automatic search. The request may also include album and track duration. You can provide your own LRC for local viewing.",
        ),
        [["LRCLIB", "https://lrclib.net/"]],
      ],
      [
        "updates",
        t("Версии и загрузки", "Versions and downloads"),
        t(
          "Главная страница запрашивает у GitHub номер последнего выпуска при открытии и затем каждые пять минут, пока вкладка видна. Плеер Windows проверяет обновления при запуске и по вашей команде. Загрузки идут через GitHub. При сетевых запросах сервисы получают ваш IP-адрес и технические заголовки запроса.",
          "The homepage requests the latest release number from GitHub when opened and every five minutes while visible. The Windows player checks for updates on startup and on request. GitHub serves downloads. Online services receive your IP address and technical request headers.",
        ),
        [
          [
            t("Конфиденциальность GitHub", "GitHub privacy statement"),
            "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
          ],
        ],
      ],
      [
        "wrapped",
        t("Медиатека и Melo Wrapped", "Your library and Melo Wrapped"),
        t(
          "Плеер Windows хранит на устройстве сведения о файлах и папках, метаданные, тексты, очередь, настройки, аудиопрофили, локальные копии и статистику. В истории остаются последние 500 прослушиваний. Общие итоги сохраняются отдельно. С 1.8.0 время прослушивания учитывается по дням. Карточки Wrapped создаются локально.",
          "The Windows player stores file and folder references, metadata, lyrics, queue, preferences, audio profiles, local backups and statistics on your device. History keeps the last 500 plays. Lifetime totals are kept separately. From 1.8.0 listening time is recorded by day. Wrapped cards are created locally.",
        ),
      ],
      [
        "discord",
        t("Discord Rich Presence", "Discord Rich Presence"),
        t(
          "Функция выключена по умолчанию. Если её включить, Melo передаёт настольному Discord название, исполнителя, время начала и окончания трека и указанную вами публичную ссылку на обложку. Не используйте закрытые ссылки. Видимость статуса зависит от настроек Discord. При паузе, отключении функции или закрытии Melo плеер снимает статус.",
          "This feature is off by default. When enabled, Melo sends the track title, artist, start and end times and any public artwork URL you provide to the Discord desktop app. Avoid private URLs. Discord settings control who can see your activity. Melo clears the status when you pause, disable the feature or close the player.",
        ),
        [
          [
            t("Политика Discord", "Discord privacy policy"),
            "https://discord.com/privacy",
          ],
        ],
      ],
      [
        "storage",
        t("Управление данными", "Managing your data"),
        t(
          "Локальные данные могут сохраняться, пока вы не очистите профиль приложения. Удаление трека из медиатеки не стирает оригинал и не обнуляет статистику. Перед очисткой профиля сделайте копию важных данных. Экспортированные PNG и ZIP хранятся в выбранной папке, удаляйте их отдельно.",
          "Local records can remain until you clear the application profile. Removing a library entry does not delete the original file or reset listening statistics. Back up important data before clearing your profile. Exported PNG and ZIP files remain in the folder you selected and must be deleted separately.",
        ),
      ],
      [
        "contact",
        t("Обращения и ваши права", "Contact and your rights"),
        t(
          "Если вы пишете в Melo, мы используем адрес отправителя, текст и вложения для ответа и решения вопроса. Не отправляйте пароли или личные файлы. По адресу ниже можно запросить доступ, исправление или удаление данных переписки и уточнить сроки хранения. Доступные права зависят от применимого закона. Мы не можем дистанционно просматривать или удалять вашу локальную медиатеку.",
          "When you email Melo, we use your address, message and attachments to respond and resolve the issue. Do not send passwords or private files. Use the address below to request access, correction or deletion of correspondence or to ask about retention. Available rights depend on applicable law. We cannot remotely access or erase your local music library.",
        ),
      ],
    ],
  },
  license: {
    intro: t(
      "Исходный код плеера Melo распространяется по GNU General Public License, только версия 3 (GPL-3.0-only).",
      "Melo’s player source code is licensed under the GNU General Public License, version 3 only (GPL-3.0-only).",
    ),
    sections: [
      [
        "rights",
        t("Права на код плеера", "Rights to the player code"),
        t(
          "Вы можете запускать, изучать, изменять и распространять плеер на условиях GNU GPL v3. Это краткое описание. Полные условия изложены в тексте лицензии на английском языке.",
          "You can run, study, modify and redistribute the player under GNU GPL v3. This is a summary. The full terms are in the English license text.",
        ),
        [
          [t("Исходный код Melo", "Melo source code"), repo],
          [
            t("GNU GPL v3 на сайте GNU", "GNU GPL v3 on GNU.org"),
            "https://www.gnu.org/licenses/gpl-3.0.html",
          ],
        ],
      ],
      [
        "distribution",
        t("Распространение копий", "Distributing copies"),
        t(
          "Сохраняйте уведомления об авторских правах и лицензии, прикладывайте текст GPL и отмечайте свои изменения и их даты. При распространении сборок предоставьте соответствующий исходный код одним из способов, предусмотренных разделом 6 GPL v3.",
          "Keep copyright and license notices, include the GPL text and identify changes and their dates. If you distribute binaries, provide the corresponding source using one of the methods in section 6 of GPL v3.",
        ),
      ],
      [
        "scope",
        t("Границы лицензии", "Scope of the license"),
        t(
          "Эта лицензия относится к оригинальному коду плеера. Она не распространяется на отдельный промосайт и веб-демо Melo. У сторонних библиотек, шрифтов и иллюстраций свои условия. Лицензия не предоставляет прав на треки, обложки или тексты песен. Для ранее полученных версий проверяйте условия, сопровождавшие соответствующий выпуск.",
          "This license applies to the original player code. It does not cover the separate promotional website or Melo web demo. Third-party libraries, fonts and artwork retain their own terms. It grants no rights to tracks, cover art or lyrics. For earlier versions, check the terms supplied with the relevant release.",
        ),
      ],
      [
        "warranty",
        t("Гарантии", "Warranty"),
        t(
          "Плеер предоставляется без гарантий в пределах, допускаемых законом. Условия об ограничении гарантий и ответственности приведены в разделах 15–17 GPL v3.",
          "The player is provided without warranty to the extent permitted by law. See sections 15–17 of GPL v3 for the warranty and liability terms.",
        ),
      ],
    ],
  },
});
