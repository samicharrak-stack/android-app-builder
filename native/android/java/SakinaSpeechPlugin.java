package app.sakina.prayer;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(name = "SakinaSpeech", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
})
public class SakinaSpeechPlugin extends Plugin {
    private SpeechRecognizer recognizer;
    private PluginCall pending;
    private String partial = "";
    private String sessionId = "";
    private int generation = 0;

    @PluginMethod public void start(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (pending != null || recognizer != null) { call.reject("Speech busy", "audio-capture"); return; }
            pending = call;
            if (getPermissionState("microphone") != PermissionState.GRANTED)
                requestPermissionForAlias("microphone", call, "microphoneResult");
            else begin(call);
        });
    }
    @PermissionCallback private void microphoneResult(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (pending != call) return;
            if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
            else { pending = null; call.reject("Microphone denied", "not-allowed"); }
        });
    }
    private void begin(PluginCall call) {
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            pending = null; call.reject("No speech service", "unavailable"); return;
        }
        sessionId = call.getString("session", "");
        final int session = ++generation;
        partial = "";
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle b) {}
                public void onBeginningOfSpeech() {}
                public void onRmsChanged(float f) {}
                public void onBufferReceived(byte[] b) {}
                public void onEndOfSpeech() {}
                public void onEvent(int i, Bundle b) {}
                public void onPartialResults(Bundle b) {
                    if (session != generation) return;
                    partial = first(b); emit(partial, null, false);
                }
                public void onResults(Bundle b) {
                    if (session != generation) return;
                    String text = first(b); emit(text.isEmpty() ? partial : text, null, true); destroy();
                }
                public void onError(int code) {
                    if (session != generation) return;
                    if (!partial.isEmpty() && (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT))
                        emit(partial, null, true);
                    else emit(null, errorCode(code), true);
                    destroy();
                }
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("language", "ar-SA"));
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            recognizer.startListening(intent);
            pending = null; call.resolve();
        } catch (Exception e) { pending = null; destroy(); call.reject("Speech start failed", "audio-capture"); }
    }
    private static String first(Bundle b) {
        ArrayList<String> words = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return words == null || words.isEmpty() ? "" : words.get(0);
    }
    private static String errorCode(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not-allowed";
            case SpeechRecognizer.ERROR_NETWORK: case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network";
            case SpeechRecognizer.ERROR_NO_MATCH: case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case 12: case 13: return "language-unavailable";
            default: return "audio-capture";
        }
    }
    private void emit(String text, String error, boolean finished) {
        JSObject event = new JSObject();
        event.put("session", sessionId);
        if (text != null) event.put("text", text);
        if (error != null) event.put("error", error);
        event.put("finished", finished); notifyListeners("speech", event);
    }
    @PluginMethod public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.stopListening();
            call.resolve();
        });
    }
    @PluginMethod public void cancel(PluginCall call) {
        getActivity().runOnUiThread(() -> { cancelSession(); call.resolve(); });
    }
    private void cancelSession() {
        if (pending != null) { pending.reject("Cancelled", "aborted"); pending = null; }
        if (recognizer != null) emit(null, "aborted", true);
        destroy();
    }
    private void destroy() {
        generation++;
        if (recognizer != null) { recognizer.cancel(); recognizer.destroy(); recognizer = null; }
    }
    @Override protected void handleOnPause() { getActivity().runOnUiThread(this::cancelSession); }
    @Override protected void handleOnDestroy() { getActivity().runOnUiThread(this::cancelSession); }
}
