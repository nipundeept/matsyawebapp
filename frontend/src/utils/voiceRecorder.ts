import { Capacitor } from '@capacitor/core';
import { VoiceRecorder } from 'capacitor-voice-recorder';

export interface RecordedAudioClip {
  blob: Blob;
  filename: string;
  durationMs: number;
}

export interface ActiveRecordingHandle {
  stop: () => Promise<RecordedAudioClip>;
  cancel: () => Promise<void>;
}

function pickWebRecorderOptions(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'audio/webm', extension: 'webm' };
  }
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', extension: 'webm' },
    { mimeType: 'audio/webm', extension: 'webm' },
    { mimeType: 'audio/ogg;codecs=opus', extension: 'ogg' },
    { mimeType: 'audio/mp4', extension: 'm4a' },
  ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: '', extension: 'webm' };
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.includes(',') ? base64.split(',').pop() || '' : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function extensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('ogg') || lower.includes('opus')) return 'ogg';
  if (lower.includes('mp3') || lower.includes('mpeg')) return 'mp3';
  if (lower.includes('aac') || lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  return 'm4a';
}

async function startNativeRecording(): Promise<ActiveRecordingHandle> {
  const perm = await VoiceRecorder.hasAudioRecordingPermission();
  if (!perm.value) {
    const req = await VoiceRecorder.requestAudioRecordingPermission();
    if (!req.value) {
      throw new Error('Microphone permission denied. Allow microphone access in Android Settings.');
    }
  }

  const startedAt = Date.now();
  await VoiceRecorder.startRecording();

  return {
    stop: async () => {
      const result = await VoiceRecorder.stopRecording();
      const mimeType = result.value.mimeType || 'audio/aac';
      const normalizedMime = mimeType.includes('aac') ? 'audio/mp4' : mimeType;
      const b64 = result.value.recordDataBase64 ?? '';
      const blob = base64ToBlob(b64, normalizedMime);
      const durationMs = result.value.msDuration || Date.now() - startedAt;
      return {
        blob,
        filename: `voice-query.${extensionForMime(normalizedMime)}`,
        durationMs,
      };
    },
    cancel: async () => {
      try {
        await VoiceRecorder.stopRecording();
      } catch {
        // Ignore if already stopped
      }
    },
  };
}

async function startWebRecording(): Promise<ActiveRecordingHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone recording unavailable in this browser. Type or tap a quick question below.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const { mimeType, extension } = pickWebRecorderOptions();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks: Blob[] = [];
  const startedAt = Date.now();

  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.start();

  return {
    stop: () =>
      new Promise<RecordedAudioClip>((resolve, reject) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((tr) => tr.stop());
          const durationMs = Date.now() - startedAt;
          const blob = new Blob(chunks, {
            type: mimeType || recorder.mimeType || 'audio/webm',
          });
          resolve({
            blob,
            filename: `voice-query.${extension}`,
            durationMs,
          });
        };
        recorder.onerror = () => {
          stream.getTracks().forEach((tr) => tr.stop());
          reject(new Error('Audio recording failed. Please try again.'));
        };
        recorder.stop();
      }),
    cancel: async () => {
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } finally {
        stream.getTracks().forEach((tr) => tr.stop());
      }
    },
  };
}

/**
 * Start voice recording using native Capacitor VoiceRecorder on Android/iOS
 * (falling back if needed) and standard MediaRecorder on web browsers.
 */
export async function startPlatformVoiceRecording(): Promise<ActiveRecordingHandle> {
  if (Capacitor.isNativePlatform()) {
    try {
      const canNative = await VoiceRecorder.canDeviceVoiceRecord();
      if (canNative.value) {
        return await startNativeRecording();
      }
    } catch {
      // Fall through to WebView MediaRecorder if native plugin is unavailable
    }
  }
  return startWebRecording();
}
