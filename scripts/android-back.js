import { App } from '@capacitor/app';

App.addListener('backButton', async () => {
  const handled = typeof window.notepadHandleBack === 'function'
    && window.notepadHandleBack();

  if (!handled) {
    await App.exitApp();
  }
});
