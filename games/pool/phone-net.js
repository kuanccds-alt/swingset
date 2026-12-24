window.PhoneSocket = class {
  constructor() {
    this.readyState = 0;
    const link = SHELL.attach((m) => { if (this.onmessage) this.onmessage({ data: JSON.stringify(m) }); });
    this.send = (text) => { const m = JSON.parse(text); link.send(m); };
    setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen(); });
  }
};
