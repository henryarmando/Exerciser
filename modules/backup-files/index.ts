import { requireNativeModule, type NativeModule } from 'expo';

declare class BackupFilesModule extends NativeModule {
  save(name: string, text: string): Promise<'saved' | 'cancelled' | 'noSpace' | 'failed' | 'unsure'>;
  /** The text is there only if the state is "opened". */
  open(): Promise<{ state: 'opened' | 'cancelled' | 'tooLarge' | 'failed'; text: string | null }>;
  wasSaveCutOff(): boolean;
}

export const BackupFiles = requireNativeModule<BackupFilesModule>('BackupFiles');
