(function () {
	var layout = document.querySelector('.playlist-layout');
	var iframeEl = document.getElementById('talks-player');
	var listEl = layout ? layout.querySelector('.playlist-list') : null;
	if (!layout || !iframeEl || !listEl) return;

	var playlistId = layout.getAttribute('data-playlist-id');
	var player = null;
	var playerReady = false;
	var liveSynced = false;
	var cuedFallback = false;
	var knownMeta = Object.create(null);

	// Capture build-time pre-rendered metadata so known videos render instantly
	var initialButtons = listEl.querySelectorAll('.playlist-item');
	for (var i = 0; i < initialButtons.length; i++) {
		var btn = initialButtons[i];
		var vid = btn.getAttribute('data-video-id');
		if (!vid) continue;
		var titleNode = btn.querySelector('.playlist-item-title');
		var metaNode = btn.querySelector('.playlist-item-date');
		knownMeta[vid] = {
			title: (titleNode ? titleNode.textContent : btn.getAttribute('data-video-title')) || '',
			meta: metaNode ? metaNode.textContent : ''
		};
	}

	function setActiveByIndex(activeIndex) {
		var items = listEl.querySelectorAll('.playlist-item');
		for (var idx = 0; idx < items.length; idx++) {
			var isMatch = idx === activeIndex;
			items[idx].classList.toggle('is-active', isMatch);
			if (isMatch) {
				items[idx].setAttribute('aria-current', 'true');
			} else {
				items[idx].removeAttribute('aria-current');
			}
		}
	}

	function setActiveByVideoId(videoId) {
		if (!videoId) return;
		var items = listEl.querySelectorAll('.playlist-item');
		for (var idx = 0; idx < items.length; idx++) {
			if (items[idx].getAttribute('data-video-id') === videoId) {
				setActiveByIndex(idx);
				return;
			}
		}
	}

	function fetchOEmbed(videoId, buttonEl, titleEl, metaEl) {
		var url = 'https://www.youtube.com/oembed?url=' +
			encodeURIComponent('https://www.youtube.com/watch?v=' + videoId) +
			'&format=json';
		fetch(url)
			.then(function (res) {
				if (!res.ok) throw new Error('oEmbed HTTP ' + res.status);
				return res.json();
			})
			.then(function (data) {
				var title = data && data.title ? data.title : '';
				var author = data && data.author_name ? data.author_name : '';
				if (title) {
					titleEl.textContent = title;
					buttonEl.setAttribute('data-video-title', title);
				}
				if (author && !metaEl.textContent) {
					metaEl.textContent = author;
					metaEl.hidden = false;
				}
				knownMeta[videoId] = {
					title: title || titleEl.textContent,
					meta: metaEl.textContent || author
				};
			})
			.catch(function () {
				// Keep fallback label if oEmbed fails or video is unavailable
			});
	}

	function createPlaylistButton(videoId, index, isActive) {
		var meta = knownMeta[videoId];
		var btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'playlist-item' + (isActive ? ' is-active' : '');
		btn.setAttribute('data-video-id', videoId);
		btn.setAttribute('data-index', String(index));
		if (meta && meta.title) {
			btn.setAttribute('data-video-title', meta.title);
		}
		if (isActive) {
			btn.setAttribute('aria-current', 'true');
		}

		var img = document.createElement('img');
		img.className = 'playlist-thumb';
		img.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/mqdefault.jpg';
		img.alt = '';
		img.loading = 'lazy';
		img.width = 96;
		img.height = 54;

		var info = document.createElement('span');
		info.className = 'playlist-item-info';

		var titleEl = document.createElement('span');
		titleEl.className = 'playlist-item-title';
		titleEl.textContent = (meta && meta.title) ? meta.title : ('Talk #' + (index + 1));

		var metaEl = document.createElement('span');
		metaEl.className = 'playlist-item-date';
		if (meta && meta.meta) {
			metaEl.textContent = meta.meta;
		} else {
			metaEl.hidden = true;
		}

		info.appendChild(titleEl);
		info.appendChild(metaEl);
		btn.appendChild(img);
		btn.appendChild(info);

		if (!meta || !meta.title) {
			fetchOEmbed(videoId, btn, titleEl, metaEl);
		}

		return btn;
	}

	function syncPlaylist(ids) {
		if (!Array.isArray(ids) || ids.length === 0) return;
		liveSynced = true;

		var currentItems = listEl.querySelectorAll('.playlist-item');
		var sameOrder = currentItems.length === ids.length;
		if (sameOrder) {
			for (var i = 0; i < ids.length; i++) {
				if (currentItems[i].getAttribute('data-video-id') !== ids[i]) {
					sameOrder = false;
					break;
				}
			}
		}

		var activeIdx = 0;
		if (player && typeof player.getPlaylistIndex === 'function') {
			var idx = player.getPlaylistIndex();
			if (typeof idx === 'number' && idx >= 0 && idx < ids.length) {
				activeIdx = idx;
			}
		}

		if (sameOrder) {
			for (var j = 0; j < currentItems.length; j++) {
				currentItems[j].setAttribute('data-index', String(j));
			}
			setActiveByIndex(activeIdx);
			return;
		}

		var frag = document.createDocumentFragment();
		for (var k = 0; k < ids.length; k++) {
			frag.appendChild(createPlaylistButton(ids[k], k, k === activeIdx));
		}
		listEl.textContent = '';
		listEl.appendChild(frag);
	}

	// Delegate clicks on playlist sidebar items
	listEl.addEventListener('click', function (e) {
		var btn = e.target.closest('.playlist-item');
		if (!btn) return;
		var videoId = btn.getAttribute('data-video-id');
		var indexAttr = btn.getAttribute('data-index');
		var index = indexAttr !== null ? parseInt(indexAttr, 10) : -1;

		if (playerReady && liveSynced && player && typeof player.playVideoAt === 'function' && index >= 0) {
			player.playVideoAt(index);
			setActiveByIndex(index);
			return;
		}

		// Fallback before YouTube IFrame API finishes initializing
		if (videoId) {
			var currentIframe = document.getElementById('talks-player');
			if (currentIframe) {
				currentIframe.src = 'https://www.youtube.com/embed/' +
					encodeURIComponent(videoId) +
					'?list=' + encodeURIComponent(playlistId) +
					'&autoplay=1&enablejsapi=1&rel=0';
				var title = btn.getAttribute('data-video-title');
				if (title) currentIframe.title = title;
			}
			setActiveByVideoId(videoId);
		}
	});

	function trySyncFromPlayer() {
		if (!player || typeof player.getPlaylist !== 'function') return false;
		var ids = player.getPlaylist();
		if (Array.isArray(ids) && ids.length > 0) {
			syncPlaylist(ids);
			return true;
		}
		return false;
	}

	function handleReady() {
		playerReady = true;
		if (!trySyncFromPlayer() && !cuedFallback && typeof player.cuePlaylist === 'function') {
			cuedFallback = true;
			player.cuePlaylist({ listType: 'playlist', list: playlistId });
		}
	}

	function handleStateChange() {
		if (!liveSynced) {
			trySyncFromPlayer();
		}
		if (player && typeof player.getPlaylistIndex === 'function') {
			var idx = player.getPlaylistIndex();
			if (typeof idx === 'number' && idx >= 0) {
				setActiveByIndex(idx);
				var activeBtn = listEl.querySelector('.playlist-item.is-active');
				if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
					activeBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				}
				return;
			}
		}
		if (player && typeof player.getVideoData === 'function') {
			var data = player.getVideoData();
			if (data && data.video_id) {
				setActiveByVideoId(data.video_id);
			}
		}
	}

	function initYouTubePlayer() {
		if (!window.YT || !window.YT.Player) return;
		player = new window.YT.Player('talks-player', {
			events: {
				onReady: handleReady,
				onStateChange: handleStateChange
			}
		});
	}

	// Load YouTube IFrame Player API asynchronously
	var prevReady = window.onYouTubeIframeAPIReady;
	window.onYouTubeIframeAPIReady = function () {
		if (typeof prevReady === 'function') prevReady();
		initYouTubePlayer();
	};

	if (window.YT && window.YT.Player) {
		initYouTubePlayer();
	} else {
		var tag = document.createElement('script');
		tag.src = 'https://www.youtube.com/iframe_api';
		tag.async = true;
		var firstScript = document.getElementsByTagName('script')[0];
		firstScript.parentNode.insertBefore(tag, firstScript);
	}
})();
