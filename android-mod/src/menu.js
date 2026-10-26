import Java from 'frida-java-bridge';
import { defaults, sanitize, features } from './settings.js';

export function installMenu(state, capabilities, diagnostics) {
  Java.perform(() => {
    const Activity = Java.use('android.app.Activity');
    const Frame = Java.use('android.widget.FrameLayout');
    const Linear = Java.use('android.widget.LinearLayout');
    const Scroll = Java.use('android.widget.ScrollView');
    const Text = Java.use('android.widget.TextView');
    const Button = Java.use('android.widget.Button');
    const Params = Java.use('android.widget.FrameLayout$LayoutParams');
    const LinearParams = Java.use('android.widget.LinearLayout$LayoutParams');
    const Gradient = Java.use('android.graphics.drawable.GradientDrawable');
    const Color = Java.use('android.graphics.Color');
    const Typeface = Java.use('android.graphics.Typeface');
    const File = Java.use('java.io.File');
    const FileReader = Java.use('java.io.FileReader');
    const BufferedReader = Java.use('java.io.BufferedReader');
    const Writer = Java.use('java.io.FileWriter');
    const callbacks = new Map();
    let sequence = 0;
    let overlay = null;
    let currentActivity = null;
    let config = null;
    let refresh = () => {};
    let tab = 0;
    const keep = [];
    const click = Java.registerClass({
      name: 're.dropprompt.granny3.MenuClick',
      implements: [Java.use('android.view.View$OnClickListener')],
      fields: { callbackId: 'int' },
      methods: { onClick() { callbacks.get(this.callbackId.value)?.(); } },
    });
    const listen = (view, fn) => {
      const id = ++sequence;
      callbacks.set(id, fn);
      const listener = click.$new();
      listener.callbackId.value = id;
      view.setOnClickListener(listener);
      keep.push(listener);
    };
    const color = hex => Color.parseColor(hex);
    let density = 1;
    const dp = n => Math.round(n * density);
    const background = (hex, radius = 14, border = null) => {
      const drawable = Gradient.$new();
      drawable.setColor(color(hex));
      drawable.setCornerRadius(dp(radius));
      if (border) drawable.setStroke(dp(1), color(border));
      return drawable;
    };
    function save() {
      let writer;
      try {
        writer = Writer.$new(config);
        writer.write.overload('java.lang.String').call(writer, JSON.stringify(state));
      } catch (error) {
        diagnostics.lastError = `Не удалось сохранить настройки: ${error}`;
      } finally { if (writer) writer.close(); }
    }
    function load(activity) {
      config = File.$new(activity.getFilesDir(), 'dropprompt.json');
      if (!config.exists()) return;
      let reader;
      try {
        reader = BufferedReader.$new(FileReader.$new(config));
        let line;
        let content = '';
        while ((line = reader.readLine()) !== null && content.length < 16384) content += line;
        Object.assign(state, sanitize(JSON.parse(content)));
      } catch (error) {
        diagnostics.lastError = `Настройки сброшены: ${error}`;
        Object.assign(state, defaults);
      } finally { if (reader) reader.close(); }
    }
    function attach(activity) {
      if (!activity.getClass().getName().toString().includes('UnityPlayerActivity')) return;
      if (currentActivity?.equals(activity)) { refresh(); return; }
      currentActivity = Java.retain(activity);
      callbacks.clear();
      keep.length = 0;
      density = activity.getResources().getDisplayMetrics().density.value;
      load(activity);
      overlay = Frame.$new(activity);
      const panel = Linear.$new(activity);
      panel.setOrientation(1);
      panel.setPadding(dp(16), dp(10), dp(16), dp(12));
      panel.setBackground(background('#11131D', 20, '#353346'));
      panel.setElevation(dp(12));
      const metrics = activity.getResources().getDisplayMetrics();
      const width = Math.min(dp(340), metrics.widthPixels.value - dp(24));
      const height = Math.min(dp(450), metrics.heightPixels.value - dp(40));
      const panelParams = Params.$new(width, height);
      panelParams.gravity.value = 51;
      panelParams.leftMargin.value = dp(12);
      panelParams.topMargin.value = dp(20);
      overlay.addView(panel, panelParams);
      function label(text, size, hex, bold = false) {
        const view = Text.$new(activity);
        view.setText(Java.use('java.lang.String').$new(text));
        view.setTextSize(size);
        view.setTextColor(color(hex));
        if (bold) view.setTypeface(Typeface.DEFAULT.value, 1);
        return view;
      }
      const header = Linear.$new(activity);
      header.setGravity(16);
      header.setPadding(0, dp(4), 0, dp(12));
      header.addView(label('DP  /  GRANNY 3', 17, '#F0EDFF', true), LinearParams.$new(0, dp(36), 1));
      const hide = label('—', 23, '#B4A1FF');
      hide.setGravity(17);
      header.addView(hide, LinearParams.$new(dp(40), dp(36)));
      panel.addView(header);
      const bubble = label('DP', 17, '#F0EDFF', true);
      bubble.setGravity(17);
      bubble.setBackground(background('#29223E', 28, '#9B80FF'));
      bubble.setElevation(dp(10));
      const bubbleParams = Params.$new(dp(52), dp(52));
      bubbleParams.gravity.value = 51;
      bubbleParams.leftMargin.value = dp(12);
      bubbleParams.topMargin.value = dp(20);
      overlay.addView(bubble, bubbleParams);
      bubble.setVisibility(8);
      listen(hide, () => { panel.setVisibility(8); bubble.setVisibility(0); });
      listen(bubble, () => { panel.setVisibility(0); bubble.setVisibility(8); });
      let x0 = 0, y0 = 0, startX = 0, startY = 0;
      const drag = Java.registerClass({
        name: `re.dropprompt.granny3.Drag${sequence}`,
        implements: [Java.use('android.view.View$OnTouchListener')],
        methods: {
          onTouch(view, event) {
            switch (event.getActionMasked()) {
              case 0:
                x0 = event.getRawX(); y0 = event.getRawY();
                startX = panel.getX(); startY = panel.getY(); return true;
              case 2:
                panel.setX(Math.max(0, Math.min(overlay.getWidth() - panel.getWidth(), startX + event.getRawX() - x0)));
                panel.setY(Math.max(0, Math.min(overlay.getHeight() - panel.getHeight(), startY + event.getRawY() - y0)));
                return true;
              default: return true;
            }
          },
        },
      });
      const dragListener = drag.$new();
      header.setOnTouchListener(dragListener);
      keep.push(dragListener);
      const tabs = Linear.$new(activity);
      tabs.setPadding(0, 0, 0, dp(10));
      const tabButtons = [];
      ['Игрок', 'Враги', 'Мир'].forEach((title, index) => {
        const button = Button.$new(activity);
        button.setText(Java.use('java.lang.String').$new(title));
        button.setTextSize(12);
        button.setAllCaps(false);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        const params = LinearParams.$new(0, dp(42), 1);
        params.setMargins(dp(2), 0, dp(2), 0);
        tabs.addView(button, params);
        tabButtons.push(button);
        listen(button, () => { tab = index; refresh(); });
      });
      panel.addView(tabs);
      const scroll = Scroll.$new(activity);
      const content = Linear.$new(activity);
      content.setOrientation(1);
      scroll.addView(content);
      panel.addView(scroll, LinearParams.$new(-1, 0, 1));
      const status = label('', 10, '#A49BB9');
      status.setPadding(0, dp(10), 0, 0);
      panel.addView(status);
      const rowViews = [];
      features.forEach(feature => {
        const row = Linear.$new(activity);
        row.setOrientation(1);
        row.setPadding(dp(12), dp(10), dp(12), dp(10));
        row.setBackground(background('#1B1D2B', 12));
        const params = LinearParams.$new(-1, -2);
        params.setMargins(0, 0, 0, dp(8));
        content.addView(row, params);
        const title = label('', 14, '#EEEAF8', true);
        const detail = label(feature.detail, 11, '#9993AE');
        detail.setPadding(0, dp(5), 0, 0);
        row.addView(title);
        row.addView(detail);
        rowViews.push({ feature, row, title, detail });
        listen(row, () => {
          if (!capabilities[feature.key]) return;
          if (feature.key === 'speed') {
            const values = [1, 1.5, 2, 3];
            state.speed = values[(values.indexOf(state.speed) + 1) % values.length];
          } else state[feature.key] = !state[feature.key];
          save(); refresh();
        });
      });
      refresh = () => {
        tabButtons.forEach((button, index) => {
          button.setBackground(background(index === tab ? '#9270EE' : '#242333', 10));
          button.setTextColor(color(index === tab ? '#FFFFFF' : '#B4ACC8'));
        });
        rowViews.forEach(({ feature, row, title, detail }) => {
          row.setVisibility(feature.tab === tab ? 0 : 8);
          const available = capabilities[feature.key];
          row.setAlpha(available ? 1 : 0.45);
          const value = feature.key === 'speed' ? `×${state.speed}` : (state[feature.key] ? 'ВКЛ' : 'ВЫКЛ');
          title.setText(Java.use('java.lang.String').$new(`${feature.label}   ${available ? value : 'НЕДОСТУПНО'}`));
          detail.setText(Java.use('java.lang.String').$new(available ? feature.detail : 'Методы не найдены или ещё загружаются'));
        });
        status.setText(Java.use('java.lang.String').$new(diagnostics.lastError || diagnostics.status));
      };
      refresh();
      activity.addContentView(overlay, Params.$new(-1, -1));
    }
    const resume = Activity.onResume.overload();
    resume.implementation = function () {
      resume.call(this);
      try { attach(this); } catch (error) { console.error(`Menu: ${error.stack || error}`); }
    };
    setInterval(() => {
      if (currentActivity) Java.scheduleOnMainThread(() => {
        try { refresh(); } catch (error) { console.error(`Refresh: ${error}`); }
      });
    }, 1200);
  });
}
