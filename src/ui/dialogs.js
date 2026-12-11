export function createDialogController({ $ }) {
  function askConfirm(message) {
    return new Promise(resolve => {
      const box = $('confirmDialog');
      const cancelButton = $('dialogCancel');
      const confirmButton = $('dialogConfirm');
      $('dialogTitle').textContent = 'Konfirmasi';
      $('dialogMessage').textContent = message;
      confirmButton.textContent = 'Ya';
      box.hidden = false;
      const finish = value => {
        box.hidden = true;
        cancelButton.removeEventListener('click', cancel);
        confirmButton.removeEventListener('click', confirm);
        resolve(value);
      };
      const cancel = () => finish(false);
      const confirm = () => finish(true);
      cancelButton.addEventListener('click', cancel);
      confirmButton.addEventListener('click', confirm);
    });
  }

  function askText(title, message, initial = '', inputType = 'text', maxLength = 120) {
    return new Promise(resolve => {
      const box = $('confirmDialog');
      const messageElement = $('dialogMessage');
      const cancelButton = $('dialogCancel');
      const confirmButton = $('dialogConfirm');
      $('dialogTitle').textContent = title;
      messageElement.textContent = message;
      const input = document.createElement('input');
      input.className = 'dialog-input';
      input.type = inputType;
      input.autocomplete = inputType === 'password' ? 'new-password' : 'off';
      input.value = initial;
      input.maxLength = maxLength;
      messageElement.after(input);
      confirmButton.textContent = 'Simpan';
      const finish = value => {
        box.hidden = true;
        input.remove();
        confirmButton.textContent = 'Ya';
        cancelButton.removeEventListener('click', cancel);
        confirmButton.removeEventListener('click', confirm);
        resolve(value);
      };
      const cancel = () => finish(null);
      const confirm = () => finish(input.value);
      cancelButton.addEventListener('click', cancel);
      confirmButton.addEventListener('click', confirm);
      box.hidden = false;
      input.focus();
    });
  }

  function askLongText(title, message, initial = '') {
    return new Promise(resolve => {
      const box = $('confirmDialog');
      const messageElement = $('dialogMessage');
      const cancelButton = $('dialogCancel');
      const confirmButton = $('dialogConfirm');
      $('dialogTitle').textContent = title;
      messageElement.textContent = message;
      const input = document.createElement('textarea');
      input.className = 'dialog-textarea';
      input.value = initial;
      messageElement.after(input);
      confirmButton.textContent = 'Simpan';
      const finish = value => {
        box.hidden = true;
        input.remove();
        confirmButton.textContent = 'Hapus';
        cancelButton.removeEventListener('click', cancel);
        confirmButton.removeEventListener('click', confirm);
        resolve(value);
      };
      const cancel = () => finish(null);
      const confirm = () => finish(input.value);
      cancelButton.addEventListener('click', cancel);
      confirmButton.addEventListener('click', confirm);
      box.hidden = false;
      input.focus();
    });
  }

  function showFeature(title, html) {
    $('featureTitle').textContent = title;
    $('featureBody').innerHTML = html;
    $('featureDialog').hidden = false;
  }

  return { askConfirm, askText, askLongText, showFeature };
}
