export interface TranscriptionProvider { transcribe(input: { audio: Buffer; mimeType: string; language: 'en' | 'sw' }): Promise<{ text: string; language: string }>; }
export interface SpeechProvider { synthesize(input: { text: string; language: 'en' | 'sw'; speed: number }): Promise<{ audio: Buffer; mimeType: string }>; }
export class LearningVoiceService {
  constructor(private transcription: TranscriptionProvider, private speech: SpeechProvider) {}
  async transcribe(input: { audio: Buffer; mimeType: string; language: 'en' | 'sw' }) {
    if (!input.audio.length) throw new Error('Audio is required');
    if (input.audio.length > 10 * 1024 * 1024) throw new Error('Audio file exceeds 10 MB');
    const supportedTypes = ['audio/webm', 'audio/wav', 'audio/mpeg', 'audio/mp4'];
    if (!supportedTypes.includes(input.mimeType)) throw new Error('Unsupported audio format');
    return this.transcription.transcribe(input);
  }
  async speak(input: { text: string; language: 'en' | 'sw'; speed?: number }) {
    if (!input.text.trim()) throw new Error('Text is required');
    if (input.text.length > 5000) throw new Error('Speech text is too long');
    const speed = input.speed ?? 1;
    if (speed < 0.75 || speed > 1.5) throw new Error('Unsupported playback speed');
    return this.speech.synthesize({ text: input.text, language: input.language, speed });
  }
}
