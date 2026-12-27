var activeReplayEngine = null;
var replayEngineReady;
var replayLoadQueue = Promise.resolve();
var classicReplayHasWarning = false;
var remasteredTerrainPromise;
var remasteredFactoryPromise;
var classicRuleset = "classic-1.5.38-rules1";

function replay_engine_format(bytes) {
    if (bytes.length < 30) throw new Error("录像文件过短");
    var data = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var magic = new DataView(data.buffer, data.byteOffset).getUint32(12, true);
    if (magic !== 0x53526572 && magic !== 0x53526573) throw new Error("无法识别为星际争霸录像");
    return magic === 0x53526573 || (data[28] === 0x78 && (data[28] * 256 + data[29]) % 31 === 0)
        ? "remastered" : "classic";
}

function initialize_replay_engine(format, factory) {
    var canvas = document.getElementById("canvas");
    return new Promise(function(resolve, reject) {
        Module = factory({
            canvas: canvas,
            print: console.log,
            printErr: console.error,
            setWindowTitle: function() { document.title = window.OPENBW_WINDOW_TITLE || "StarCraft Replay Viewer"; },
            locateFile: function(name) {
                return format === "remastered"
                    ? "v1.4/remastered/" + name + "?ver=1.5.38-camera1"
                    : "v1.4/" + name + "?ver=1.5.38-camera1";
            },
            onProfileReview: show_profile_review,
            onProfileReviewEnd: finish_profile_review,
            onReplayOperationWarning: show_replay_operation_warning,
            onAbort: function(reason) { reject(new Error(String(reason))); },
            onRuntimeInitialized: function() {
                Module = this;
                Module.replayFormat = format;
                Object.keys(Module).forEach(function(name) {
                    if (name[0] === "_" && typeof Module[name] === "function") window[name] = Module[name];
                });
                window.UTF8ToString = Module.UTF8ToString;
                activeReplayEngine = format;
                resolve();
            }
        });
    });
}

function get_remastered_factory() {
    if (!remasteredFactoryPromise) {
        remasteredFactoryPromise = new Promise(function(resolve, reject) {
            var script = document.createElement("script");
            script.src = "v1.4/remastered/openbw.js?ver=1.5.38-camera1";
            script.onload = function() { resolve(createRemasteredReplayEngine); };
            script.onerror = function() { reject(new Error("无法加载重制版录像引擎")); };
            document.head.appendChild(script);
        }).catch(function(error) { remasteredFactoryPromise = null; throw error; });
    }
    return remasteredFactoryPromise;
}

// Cached classic resources do not imply permission to download Remastered terrain.
function confirm_terrain_download() {
    return new Promise(function(resolve, reject) {
        var dialog = document.getElementById("resource-consent");
        var button = document.getElementById("confirm-online-game-resources");
        var localButton = document.getElementById("select-local-game-resources");
        var description = document.getElementById("resource-consent-description");
        var original = description.textContent;
        var confirmed = false;

        function confirm() {
            confirmed = true;
            resourceMode = "online";
            dialog.close();
        }

        dialog.addEventListener("close", function() {
            button.removeEventListener("click", confirm);
            localButton.hidden = false;
            description.textContent = original;
            if (confirmed) resolve();
            else reject(new Error("已取消下载重制版地形资源。"));
        }, {once: true});
        button.addEventListener("click", confirm);
        localButton.hidden = true;
        description.textContent = "播放这场重制版录像还需要下载 terrain.mpq 地形资源。";
        show_resource_consent();
    });
}

async function prepare_replay_engine(bytes) {
    await replayEngineReady;
    var format = replay_engine_format(bytes);
    if (format === activeReplayEngine) return;
    var factory = createClassicReplayEngine;
    if (format === "remastered") {
        factory = await get_remastered_factory();
        if (!files[3] && resourceMode === "cached") {
            await confirm_terrain_download();
        }
        if (!files[3] && resourceMode !== "online") {
            throw new Error("缺少重制版录像用的 terrain.mpq。请刷新页面并在确认弹窗中选择在线加载，或连同本地游戏资源一起导入。");
        }
        if (!files[3] && !remasteredTerrainPromise) {
            var updateTerrain = show_resource_download_progress("首次播放重制版录像需要下载地形资源，请耐心等待。", [18313348]);
            remasteredTerrainPromise = download_mpq_from_mirrors("remastered/terrain.mpq", function(loaded, total) {
                updateTerrain(0, loaded, total);
            }).then(function(blob) {
                    if (db_handle) store_blob(db_handle.transaction(["mpqs"], "readwrite").objectStore("mpqs"), "terrain.mpq", blob);
                    return blob;
                }).catch(function(error) { remasteredTerrainPromise = null; throw error; });
        }
        if (!files[3]) files[3] = await remasteredTerrainPromise;
    }
    var buffers = await Promise.all(files.slice(0, format === "remastered" ? 4 : 3)
        .map(function(file) { return file.arrayBuffer(); }));
    if (main_has_been_called) {
        Module.set_volume(0);
        Module.disposeReplayEngine();
    }
    main_has_been_called = false;
    viewerMainLoopPausedForIdle = false;
    js_read_buffers = buffers.map(function(buffer) { return new Int8Array(buffer); });
    replayEngineReady = initialize_replay_engine(format, factory);
    await replayEngineReady;
}

async function get_prechecked_replay_rules(bytes) {
    if (!ajax_object.replay_file || activeReplayEngine !== "classic" ||
        typeof Module._replay_install_verified_rules !== "function" || !window.crypto?.subtle) return null;
    var params = new URLSearchParams(window.location.hash.slice(1));
    var rule = params.get("rule");
    var expected = params.get("sha256");
    if (!rule || rule.length > 35000 || !/^[0-9a-f]{64}$/.test(expected || "")) return null;

    var fields = rule.split("_");
    if (fields.length < 4 || fields.length > 4100 || fields.length % 2 !== 0 || fields[0] !== classicRuleset ||
        fields.slice(1).some(function(field) { return !/^\d{1,10}$/.test(field); })) return null;

    var events = [];
    for (var i = 4; i < fields.length; i += 2) {
        events.push([Number(fields[i]), Number(fields[i + 1])]);
    }
    try {
        var digest = new Uint8Array(await window.crypto.subtle.digest("SHA-256", bytes));
        var key = Array.from(digest, function(value) { return value.toString(16).padStart(2, "0"); }).join("");
        return key === expected ? [Number(fields[1]), Number(fields[2]), Number(fields[3]), events] : null;
    } catch (error) {
        return null;
    }
}

function apply_prechecked_replay_rules(recipe) {
    if (!Array.isArray(recipe) || recipe.length !== 4) return;
    var [profile, extra, frames, events] = recipe;
    if (!Number.isInteger(profile) || profile < 0 || profile > 4 || ![0, 16, 32, 48].includes(extra) ||
        !Number.isInteger(frames) || frames !== _replay_get_value(4) || !Array.isArray(events) || events.length > 2048) return;
    var words = new Uint32Array(events.length * 2);
    for (var i = 0; i < events.length; ++i) {
        var pair = events[i];
        if (!Array.isArray(pair) || pair.length !== 2 || !Number.isInteger(pair[0]) || pair[0] < 0 || pair[0] > frames ||
            !Number.isInteger(pair[1]) || pair[1] < 1 || pair[1] > 65535) return;
        words[2 * i] = pair[0];
        words[2 * i + 1] = pair[1];
    }
    var pointer = words.length ? _malloc(words.byteLength) : 0;
    if (words.length && !pointer) return;
    try {
        if (pointer) Module.HEAPU32.set(words, pointer >>> 2);
        if (Module._replay_install_verified_rules(profile, extra, frames, pointer, events.length)) update_info_tab();
    } finally {
        if (pointer) _free(pointer);
    }
}

function load_replay_bytes(bytes) {
    replayLoadQueue = replayLoadQueue.then(async function() {
        await prepare_replay_engine(bytes);
        var recipe = await get_prechecked_replay_rules(bytes);
        var buffer = allocate_replay_buffer(bytes);
        reviewDialog.close();
        classicReplayHasWarning = false;
        try {
            start_replay(buffer, bytes.length);
            if (recipe) apply_prechecked_replay_rules(recipe);
        }
        finally { _free(buffer); }
    }).catch(function(error) {
        handle_replay_error(error.message || String(error));
    });
    return replayLoadQueue;
}

function update_replay_version_note(id) {
    var note = document.getElementById(id);
    note.hidden = true;
    note.textContent = "";
    if (!main_has_been_called || activeReplayEngine !== "classic") return;

    var hint = _replay_get_value(7);
    var profile = _replay_get_value(8);
    var candidates = _replay_get_value(10);
    var parts = [profile ? "匹配规则 " + UTF8ToString(profile) : "经典版默认规则"];
    if (profile && (classicReplayHasWarning || _replay_get_value(9) >= 0)) parts.push("部分匹配");
    else if (profile && _replay_get_value(15)) parts.push("已加载整场预核对规则");
    else if (profile && _replay_get_value(11)) parts.push("已通过整场操作核对");
    if (profile && _replay_get_value(13)) parts.push("探机制动前判距");
    if (profile && _replay_get_value(14)) parts.push("旧版附属建筑队列");
    if (hint) parts.push("按日期推测 " + UTF8ToString(hint));
    if (candidates & (candidates - 1)) parts.push("多组规则吻合");
    note.textContent = parts.join(" · ");
    note.hidden = false;
}

var reviewDialog = document.getElementById("replay-profile-review");
var reviewProgress = document.getElementById("review-progress");
var reviewProfiles = ["1.08–1.10", "1.11–1.11b", "1.12–1.14", "1.15.x", "1.16.x"];

function show_profile_review(index, frame, probe, addonQueue) {
    hold_viewer_main_loop_awake(3000);
    resume_viewer_main_loop();
    var text = "正在准备…";
    if (index >= 0) {
        var parts = [reviewProfiles[index] + " 规则"];
        if (probe) parts.push("探机制动前判距");
        if (addonQueue) parts.push("旧版附属建筑队列");
        parts.push("已核对 " + Math.floor(100 * frame / Math.max(1, _replay_get_value(4))) + "%");
        text = parts.join(" · ");
    }
    if (reviewProgress.textContent !== text) reviewProgress.textContent = text;
    if (!reviewDialog.open) reviewDialog.showModal();
}

function finish_profile_review(frame) {
    reviewDialog.close();
    if (frame >= 0) show_replay_operation_warning(frame);
}

function skip_profile_review(event) {
    event.preventDefault();
    if (reviewDialog.open) _replay_set_value(12, 1);
}
reviewDialog.addEventListener("cancel", skip_profile_review);
document.getElementById("skip-profile-review").addEventListener("click", skip_profile_review);

function show_replay_operation_warning(frame) {
    var dialog = document.getElementById("replay-operation-warning");
    if (dialog.open) return;
    document.getElementById("replay-operation-warning-time").textContent =
        "异常时间 " + format_replay_time(frame);
    classicReplayHasWarning = true;
    update_replay_version_note("warning-version-note");
    dialog.returnValue = "exit";
    dialog.showModal();
}

document.getElementById("replay-operation-warning").addEventListener("close", function() {
    if (!main_has_been_called) return;
    if (this.returnValue === "continue") {
        _replay_set_value(1, 0);
    } else {
        handle_replay_error("");
    }
});

function handle_replay_error(message) {
    reviewDialog.close();
    if (main_has_been_called) {
        Module.set_volume(0);
        Module.disposeReplayEngine();
    }
    main_has_been_called = false;
    activeReplayEngine = null;
    replayEngineReady = Promise.resolve();
    reset_playback_state_monitor();
    stop_music_playback();
    reset_pregame_dropzone();
    reveal_pregame_homepage();
    document.body.classList.add("pregame-active");
    document.getElementById("pregame-overlay").style.display = "grid";
    var dropzone = document.querySelector(".pregame-dropzone");
    var previous = dropzone.querySelector(".replay-load-error");
    if (previous) previous.remove();
    if (embeddedReplayConfig.enabled) abort_embedded_replay_load();
    if (!message) return;
    var error = document.createElement("div");
    error.className = "replay-load-error";
    error.setAttribute("role", "alert");
    if (message === "ComputerAI" || message === "AIPatrol") message = "暂不支持内置电脑 AI。";
    if (message === "disable thingy unit") message = "该自定义地图使用了暂不支持的触发器。";
    var unsupportedTrigger = /^unknown trigger (action|condition) (\d+)$/i.exec(message);
    if (unsupportedTrigger) {
        var triggerPart = unsupportedTrigger[1].toLowerCase() === "action" ? "动作" : "条件";
        message = "地图使用了当前引擎不支持的触发" + triggerPart + "（编号 " + unsupportedTrigger[2] + "）。";
    }
    error.textContent = "无法播放录像。" + message;
    dropzone.prepend(error);
}

replayEngineReady = initialize_replay_engine("classic", createClassicReplayEngine);
