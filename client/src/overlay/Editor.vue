<script>
  import { ArrowLeft, Save, Library, Rows3, Grid3x3, Magnet } from 'lucide-vue-next';
  import ChatComposer from '@/components/create/chat/ChatComposer.vue';
  import ChatMessage from '@/components/create/chat/ChatMessage.vue';
  const msg = (content, role = 'assistant') => ({ content, role, inserted_at: new Date().toISOString() });
  import { Video as VideoIcon, Lock, Unlock, Copy, Trash2 } from 'lucide-vue-next';
  import { markRaw } from 'vue';
  import Panel from '@/editor/components/chrome/PanelHeader.vue';
  import Tool from '@/editor/components/chrome/ToolbarButton.vue';
  import { Button as Btn } from '@/components/ui/button';
  import {
    Sparkles,
    Layers,
    Undo2,
    Download,
    Eye,
    EyeOff,
    Scan,
    Maximize,
    Pause,
    Play,
    Repeat2,
    X,
    LayoutGrid,
    Type,
    Frame,
  } from 'lucide-vue-next';
  import { confirmDialog } from '@/composables/useDialogs';
  import { clone, group, groups, templates, emptyScene, layer, kits, tau, bgFor } from './kits';
  import { attrs, pose, dims, rot, draw } from './render';
  import { listOverlays, loadOverlay, saveOverlay, errorText, deleteOverlay } from './library';
  import { renderLoop } from './webm';
  import { renderPng, saveBlob, pngBlob, packScenes } from './export';
  import { chat, composeDraft } from './assistant';

  export default {
    components: {
      ArrowLeft,
      Save,
      Library,
      Rows3,
      Grid3x3,
      Magnet,
      ChatComposer,
      ChatMessage,
      VideoIcon,
      Lock,
      Unlock,
      Copy,
      Trash2,
      Panel,
      Tool,
      Btn,
      Sparkles,
      Layers,
      Undo2,
      Download,
      Eye,
      EyeOff,
      Scan,
      Maximize,
      Pause,
      Play,
      Repeat2,
      X,
    },
    data: () => ({
      loading: true,
      error: '',
      saving: false,
      revision: 0,
      conflict: false,
      sending: false,
      frameId: 0,
      autosaveTimer: null,
      dirty: false,
      start: false,
      groups,
      category: 'All',
      kitSearch: '',
      pending: null,
      bgScope: false,
      look: false,
      title: '',
      origin: 'Manual',
      mine: [],
      templates: markRaw(templates),
      kitTitle: '',
      status: '',
      snap: true,
      grid: false,
      tracks: false,
      versions: [],
      version: 0,
      messages: [],
      proposal: null,
      icons: markRaw([LayoutGrid, Layers, Type, Frame, Sparkles]),
      tabs: ['Design kits', 'Layers', 'Text', 'Frames', 'Create with AI'],
      tab: 1,
      kits: markRaw(kits),
      scenes: [emptyScene()],
      idx: 0,
      sel: -1,
      pen: null,
      from: 0,
      exportController: null,
      exportProgress: 0,
      busy: false,
      notice: '',
      defaults: { angle: 0, opacity: 100, stroke: 5, glow: 0, radius: 0 },
      k: 0,
      color: kits[0].c,
      colors: kits.slice(0, 5).map((x) => x.c),
      safe: false,
      motion: true,
      playing: false,
      t: 0,
      handle: '@channel',
      past: [],
      mode: '',
      prompt: '',
      drag: null,
    }),

    computed: {
      gallery() {
        const q = this.kitSearch.toLowerCase();
        let rows =
          this.category === 'My kits'
            ? this.mine
            : this.templates.filter((p) => this.category === 'All' || group(p.k) === this.category);
        return rows.filter((p) =>
          [p.name, kits[p.k]?.genre || '', p.k != null ? group(p.k) : ''].join(' ').toLowerCase().includes(q)
        );
      },
      bg() {
        return bgFor(this.scene, this.k);
      },
      pristine() {
        return this.scenes.length === 1 && !this.scene.layers.length && !this.scene.bg;
      },
      fields() {
        let l = this.layer;
        return [
          'angle',
          'opacity',
          ...(l.frame ? ['frame', 'h', 'size'] : l.kind ? ['width', 'height'] : ['size']),
          ...(l.kind === 'Image' ? [] : ['stroke', 'glow']),
          ...(l.kind === 'Rectangle' ? ['radius'] : []),
        ];
      },
      atKey() {
        return this.layer?.keys?.some((f) => Math.abs(f.time - this.t) < 0.01);
      },
      scene() {
        return this.scenes[this.idx];
      },
      layer() {
        return this.scene.layers[this.sel];
      },
    },
    methods: {
      async init() {
        try {
          const p = await loadOverlay(this.$route.params.id);
          if (p.kit) throw Error('Choose a saved design from My kits inside a project.');
          const { k, color, handle, motion, idx, scenes, revision } = p;
          Object.assign(this, {
            k,
            color,
            handle,
            motion,
            idx,
            scenes,
            revision,
            title: p.name,
            origin: p.origin || 'Manual',
          });
          this.start = this.pristine;
          this.look = true;
          this.messages = p.messages || [msg('Describe the overlay you want, or ask me to revise this design.')];
          this.versions = p.versions?.length ? p.versions.map((v) => JSON.stringify(v)) : [this.snapshot()];
          this.version = this.versions.length - 1;
          this.loading = false;
          await this.$nextTick();
          this.paint();
        } catch (e) {
          this.error = errorText(e);
          this.loading = false;
        }
      },
      begin(ai) {
        this.start = false;
        this.tab = ai ? 4 : 1;
      },
      async browse() {
        this.category = 'All';
        this.kitSearch = '';
        this.pending = null;
        this.open('gallery');
        try {
          this.mine = (await listOverlays()).filter((p) => p.kit);
        } catch (e) {
          this.notice = errorText(e);
        }
      },
      async choose(item) {
        try {
          let p = item.kit ? await loadOverlay(item.id) : item;
          if (!this.pristine) {
            this.pending = p;
            return;
          }
          this.useKit(p);
        } catch (e) {
          this.notice = errorText(e);
        }
      },
      async removeKit(item) {
        this.$refs.modal.close();
        try {
          if (!(await confirmDialog({ title: 'Delete kit?', message: item.name, variant: 'destructive' }))) return;
          try {
            await deleteOverlay(item.id);
            this.mine = this.mine.filter((p) => p.id !== item.id);
          } catch (e) {
            this.notice = errorText(e);
          }
        } finally {
          this.$refs.modal.showModal();
        }
      },
      group,
      useKit(p) {
        this.save();
        this.k = p.k;
        this.color = p.color;
        this.motion = p.motion;
        this.playing = p.motion;
        this.scenes = clone(p.scenes);
        this.idx = p.idx || 0;
        this.sel = -1;
        this.t = 0;
        this.look = true;
        this.handle = p.handle;
        this.proposal = null;
        this.start = false;
        this.tab = 1;
        this.pending = null;
        this.status = '';
        this.$refs.modal.close();
      },
      setBG(values) {
        this.save();
        for (let s of this.bgScope ? this.scenes : [this.scene]) s.bg = { ...s.bg, ...values };
      },
      resetBG() {
        this.save();
        for (let s of this.bgScope ? this.scenes : [this.scene]) delete s.bg;
      },
      allFrames(values) {
        this.save();
        for (let s of this.bgScope ? this.scenes : [this.scene])
          for (let l of s.layers) if (l.frame && !l.locked && !l.bar) Object.assign(l, values);
      },
      duplicateScene() {
        this.save();
        let s = clone(this.scene);
        s.name += ' copy';
        this.scenes.splice(++this.idx, 0, s);
        this.sel = -1;
      },
      removeScene() {
        if (this.scenes.length < 2) return;
        this.save();
        this.scenes.splice(this.idx, 1);
        this.idx = Math.max(0, this.idx - 1);
        this.sel = -1;
      },
      async persist(kit = false, copy = false) {
        if (this.saving || this.busy || this.loading || this.error || (this.conflict && !copy && !kit)) return false;
        const name = (kit ? this.kitTitle : this.title).trim();
        if (!name || name.length > 80) {
          this.notice = this.status = 'Enter a name of 1–80 characters';
          return false;
        }
        this.saving = true;
        this.status = 'Saving…';
        this.conflict = false;
        try {
          const state = this.documentState();
          if (!kit)
            Object.assign(state, {
              messages: this.messages.slice(-100),
              versions: this.versions.slice(-15).map((v) => JSON.parse(v)),
              origin: this.origin,
            });
          this.dirty = false;
          const p = await saveOverlay({
            id: kit || copy ? null : this.$route.params.id,
            name,
            revision: this.revision,
            state,
            kit,
          });
          if (kit) {
            this.dirty = true;
            this.$refs.modal.close();
            this.status = 'Kit saved';
          } else {
            this.revision = p.revision;
            this.status = this.dirty ? 'Unsaved changes' : 'Saved';
            if (copy) await this.$router.replace({ name: 'overlay-editor', params: { id: p.id } });
          }
          return !this.dirty;
        } catch (e) {
          this.dirty = true;
          this.conflict = e.response?.status === 409;
          this.notice = this.status = errorText(e);
          return false;
        } finally {
          this.saving = false;
        }
      },
      async back() {
        if (!this.saving && !this.busy) this.$router.push({ name: 'overlay-projects' });
      },
      async studio() {
        if (!this.dirty || (await this.persist()))
          this.$router.push({
            name: 'studio-record-session',
            query: { overlay: this.$route.params.id, scene: this.idx },
          });
      },
      styleKit(i) {
        this.save();
        this.motion = kits[i].id >= 20;
        this.k = i;
        this.color = kits[i].c;
        for (let s of this.scenes)
          for (let l of s.layers)
            if (l.frame && !l.locked) {
              l.style = 'Signature';
              l.font = kits[i].font;
              l.glow = templates[i].scenes[0].layers[0].glow;
            }
      },
      align(axis) {
        if (this.layer && !this.layer.locked) this.edit({ [axis]: axis === 'x' ? 960 : 540 });
      },
      async componentPng() {
        let l = this.layer;
        if (!l) return;
        let el = document.createElement('canvas');
        el.width = 1920;
        el.height = 1080;
        draw(
          el,
          { clear: true, layers: [{ ...l, x: 960, y: 540, keys: [], fx: 'Still' }] },
          this.k,
          this.color,
          0,
          this.handle
        );
        let b = this.box({ ...l, keys: [], fx: 'Still' }),
          u = Math.min(960, Math.ceil(Math.abs(b.w * Math.cos(b.a)) + Math.abs(b.h * Math.sin(b.a)) + 52)),
          v = Math.min(540, Math.ceil(Math.abs(b.h * Math.cos(b.a)) + Math.abs(b.w * Math.sin(b.a)) + 52)),
          out = document.createElement('canvas');
        out.width = 2 * u;
        out.height = 2 * v;
        out.getContext('2d').drawImage(el, u - 960, v - 540);
        return saveBlob(await pngBlob(out), l.name, 'png');
      },
      snapshot() {
        return JSON.stringify(this.documentState());
      },
      documentState() {
        let { idx, sel, k, color, scenes, handle, motion } = this;
        return clone({ idx, sel, k, color, scenes, handle, motion });
      },
      scroll() {
        this.$nextTick(() => {
          let el = this.$refs.thread;
          if (el) el.scrollTop = el.scrollHeight;
        });
      },
      async send(q) {
        if (this.sending || !q?.trim()) return;
        this.sending = true;
        this.prompt = '';
        this.dirty = true;
        const state = this.documentState(),
          history = this.messages.slice();
        this.messages.push(msg(q, 'user'));
        this.scroll();
        try {
          const { reply, draft } = await chat(q, state, history, this.proposal?.raw);
          this.messages.push(msg(reply));
          if (draft) {
            const { doc, fresh } = composeDraft(state, draft);
            this.proposal = { raw: draft, doc, fresh, base: JSON.stringify(state) };
          }
        } catch (e) {
          this.messages.push(msg(errorText(e), 'system'));
          this.prompt = q;
        } finally {
          this.dirty = true;
          this.scroll();
          this.sending = false;
        }
      },
      applyDraft() {
        const p = this.proposal;
        if (!p) return;
        const baseline = JSON.parse(p.base);
        baseline.sel = this.sel;
        if (JSON.stringify(baseline) !== this.snapshot()) {
          this.messages.push(
            msg('The project changed. Ask me to revise the current version before applying.', 'system')
          );
          this.scroll();
          return;
        }
        this.save();
        if (this.versions[this.version] !== this.snapshot()) this.versions.push(this.snapshot());
        const { k, scenes, color, handle, idx, motion } = p.doc;
        Object.assign(this, {
          k,
          scenes,
          color,
          handle,
          idx,
          motion,
          sel: -1,
          origin: 'AI assisted',
          proposal: null,
          look: true,
        });
        this.versions.push(this.snapshot());
        if (this.versions.length > 15) this.versions.splice(1, this.versions.length - 15);
        this.version = this.versions.length - 1;
        this.messages.push(msg('Version ' + this.version + ' applied. What would you like to refine?'));
        this.scroll();
      },
      restore() {
        this.save();
        const { idx, k, color, scenes, handle, motion } = JSON.parse(this.versions[this.version]);
        Object.assign(this, { idx, k, color, scenes, handle, motion, sel: -1, playing: false, pen: null });
        this.proposal = null;
        this.messages.push(
          msg(
            'Restored ' + (this.version ? 'version ' + this.version : 'the original') + '. What should we change next?'
          )
        );
        this.scroll();
      },
      save() {
        this.status = '';
        this.dirty = true;
        this.past.push(this.documentState());
        if (this.past.length > 50) this.past.shift();
      },
      undo() {
        this.dirty = true;
        this.status = '';
        Object.assign(this, this.past.pop());
      },
      change(o) {
        this.save();
        Object.assign(this, o);
      },
      edit(o, i = this.sel) {
        this.save();
        if (i === this.sel && this.layer.keys?.length && Object.keys(o).some((k) => attrs.includes(k))) {
          const at = pose(this.layer, this.t);
          for (const key of attrs) this.layer[key] = at[key];
        }
        Object.assign(this.scene.layers[i], o);
        if (i === this.sel && this.layer.keys?.length && Object.keys(o).some((k) => attrs.includes(k))) this.autoKey();
      },
      add(frame, i = 0) {
        this.save();
        this.scene.layers.unshift(
          frame
            ? {
                ...layer(
                  ['Webcam', 'Chat', 'Alert'][i],
                  ['WEBCAM', 'CHAT', 'ALERT'][i],
                  960,
                  500,
                  32,
                  [640, 430, 650][i],
                  [360, 720, 88][i]
                ),
                bar: i === 2,
                style: 'Notched',
              }
            : layer('Text', 'YOUR TEXT', 960, 875, 58)
        );
        this.select(0);
        this.tab = 1;
      },
      open(m) {
        this.kitTitle = (this.title + ' kit').slice(0, 80);
        this.notice = '';
        this.mode = m;
        this.playing = false;
        this.$refs.modal.showModal();
      },
      full() {
        this.$refs.stage.requestFullscreen();
      },
      num(a, v) {
        this.edit({
          [a]: Math.max(
            a === 'angle' ? -360 : ['frame', 'h', 'width', 'height', 'size'].includes(a) ? 12 : 0,
            Math.min(a === 'opacity' ? 100 : a === 'glow' || a === 'stroke' ? 120 : 4000, +v)
          ),
        });
      },
      select(i) {
        this.look = false;
        this.sel = i;
        this.playing = false;
      },
      insert(l) {
        this.save();
        this.scene.layers.unshift(l);
        this.select(0);
        this.tab = 1;
      },
      blank() {
        this.save();
        this.scenes.push({ name: 'Custom ' + (this.scenes.length + 1), clear: true, layers: [] });
        this.idx = this.scenes.length - 1;
        this.select(-1);
      },
      custom(n) {
        this.playing = false;
        this.pen = null;
        if (n === 'Text' || n === 'Frame') return this.add(n === 'Frame');
        if (n === 'Pen') {
          this.pen = [];
          this.sel = -1;
          return;
        }
        this.insert({
          ...layer(n, '', 960, 540, 0),
          kind: n,
          width: 430,
          height: 235,
          fx: 'Still',
          points:
            n === 'Polygon'
              ? [
                  [-0.5, 0],
                  [-0.3, -0.5],
                  [0.5, -0.5],
                  [0.3, 0.5],
                  [-0.5, 0.5],
                ]
              : null,
        });
      },
      finish() {
        if (!this.pen || this.pen.length < 3) return;
        let xs = this.pen.map((p) => p[0]),
          ys = this.pen.map((p) => p[1]),
          w = Math.max(1, Math.max(...xs) - Math.min(...xs)),
          h = Math.max(1, Math.max(...ys) - Math.min(...ys)),
          x = Math.min(...xs) + w / 2,
          y = Math.min(...ys) + h / 2;
        this.insert({
          ...layer('Path', '', x, y, 0),
          kind: 'Path',
          width: w,
          height: h,
          fx: 'Still',
          points: this.pen.map(([u, v]) => [(u - x) / w, (v - y) / h]),
        });
        this.pen = null;
      },
      async upload(e, kind = 'layer') {
        let file = e.target.files[0];
        if (!file) return;
        if (file.size > 8_000_000) {
          this.status = 'Choose an image under 8 MB';
          return;
        }
        try {
          let im = new Image();
          im.src = await new Promise((ok, fail) => {
            let reader = new FileReader();
            reader.onerror = fail;
            reader.onload = () => ok(reader.result);
            reader.readAsDataURL(file);
          });
          await im.decode();
          if (kind === 'bg') {
            this.setBG({ mode: 'Image', src: im.src, zoom: 100, x: 50, y: 50 });
            e.target.value = '';
            return;
          }
          if (kind === 'swap') {
            this.edit({ src: im.src });
            e.target.value = '';
            return;
          }
          let w = Math.min(640, im.width);
          this.insert({
            ...layer(file.name, '', 960, 540, 0),
            kind: 'Image',
            width: w,
            height: (w * im.height) / im.width,
            src: im.src,
            fx: 'Still',
          });
          e.target.value = '';
        } catch {
          this.status = 'Unable to load image';
        }
      },
      order(i, j) {
        if (i === j) return;
        this.save();
        let arr = this.scene.layers;
        arr.splice(j, 0, arr.splice(i, 1)[0]);
        this.select(j);
      },
      remove() {
        if (!this.layer || this.layer.locked) return;
        this.save();
        this.scene.layers.splice(this.sel, 1);
        this.sel = -1;
      },
      duplicate() {
        let l = this.layer;
        if (l)
          this.insert({
            ...clone(l),
            locked: false,
            name: l.name + ' copy',
            x: l.x + 32,
            y: l.y + 32,
          });
      },
      focusText() {
        this.$refs.text?.select();
      },
      delKey() {
        this.edit({ keys: this.layer.keys.filter((f) => Math.abs(f.time - this.t) >= 0.01) });
      },
      key() {
        this.playing = false;
        let l = this.layer,
          f = { time: this.t, x: l.x, y: l.y, z: l.z, angle: l.angle || 0, opacity: l.opacity ?? 100 };
        this.edit({
          fx: 'Still',
          keys: [...(l.keys || []).filter((p) => Math.abs(p.time - this.t) >= 0.01), f].sort((a, b) => a.time - b.time),
        });
      },
      shortcut(e) {
        if (
          this.loading ||
          this.error ||
          this.start ||
          this.$refs.modal?.open ||
          /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
        )
          return;
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
          e.preventDefault();
          this.persist();
          return;
        }
        if (e.key === 'Escape') {
          this.sel = -1;
          this.pen = null;
        }
        if (e.key === 'Enter') this.finish();
        if (e.ctrlKey && e.key === 'z' && this.past.length) {
          e.preventDefault();
          this.undo();
        }
        if (!this.layer || this.layer.locked) return;
        if (e.ctrlKey && e.key === 'd') {
          e.preventDefault();
          this.duplicate();
        }
        if (['Delete', 'Backspace'].includes(e.key)) {
          e.preventDefault();
          this.remove();
        }
        if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          let d = e.shiftKey ? 10 : 1;
          this.edit({
            x: this.layer.x + d * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
            y: this.layer.y + d * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
          });
        }
      },
      box(raw) {
        let l = pose(raw, this.motion ? this.t : 0),
          [w, h] = dims(l, this.k, this.handle),
          a = (l.angle * Math.PI) / 180,
          z = l.z / 100;
        return { x: l.x, y: l.y, a, w: (w * z) / 2, h: (h * z) / 2, z: l.z };
      },
      local(b, x, y) {
        return rot(x - b.x, y - b.y, -b.a);
      },
      unit() {
        let r = this.$refs.stage.getBoundingClientRect();
        return Math.max(1920 / r.width, 1080 / r.height);
      },
      point(e) {
        let b = this.$refs.stage.getBoundingClientRect();
        return [
          960 + (e.clientX - b.left - b.width / 2) * this.unit(),
          540 + (e.clientY - b.top - b.height / 2) * this.unit(),
        ];
      },
      hit(x, y) {
        let u = this.unit();
        if (this.layer && !this.layer.locked && !this.layer.hide) {
          let b = this.box(this.layer),
            [r, s] = this.local(b, x, y);
          if (Math.hypot(r, s + b.h + 25 * u) < 10 * u) return [this.sel, 'rotate'];
          if (Math.abs(Math.abs(r) - b.w) < 9 * u && Math.abs(Math.abs(s) - b.h) < 9 * u)
            return [this.sel, 'resize', Math.sign(r), Math.sign(s)];
        }
        return [
          this.scene.layers.findIndex((l) => {
            if (l.locked || l.hide) return false;
            let b = this.box(l),
              [r, s] = this.local(b, x, y);
            return Math.abs(r) <= b.w && Math.abs(s) <= b.h;
          }),
          'move',
        ];
      },
      down(e) {
        let [x, y] = this.point(e);
        if (this.pen) {
          this.pen.push([x, y]);
          return;
        }
        let [i, type, m, n] = this.hit(x, y);
        this.select(i);
        if (i < 0) return;
        let b = this.box(this.layer);
        this.drag = { x, y, b, type, m, n, raw: { x: this.layer.x, y: this.layer.y } };
        this.$refs.stage.setPointerCapture(e.pointerId);
      },
      move(e) {
        let [x, y] = this.point(e);
        if (!this.drag) {
          let [i, type, m, n] = this.hit(x, y);
          this.$refs.stage.style.cursor = this.pen
            ? 'crosshair'
            : i < 0
              ? 'default'
              : type === 'resize'
                ? m === n
                  ? 'nwse-resize'
                  : 'nesw-resize'
                : type === 'rotate'
                  ? 'grab'
                  : 'move';
          return;
        }
        let { b, type, m, n, raw } = this.drag,
          l = this.layer;
        if (!l) return;
        if (!this.drag.moved) {
          if (Math.abs(x - this.drag.x) + Math.abs(y - this.drag.y) < this.unit()) return;
          this.save();
          this.drag.moved = true;
          if (l.keys?.length) {
            const current = pose(l, this.t);
            for (const key of attrs) l[key] = current[key];
            raw.x = current.x;
            raw.y = current.y;
          }
        }
        if (type === 'rotate') l.angle = Math.round((Math.atan2(y - b.y, x - b.x) * 180) / Math.PI + 90);
        else if (type === 'resize') {
          let [r, s] = this.local(b, x, y),
            scale = ((r * m + b.w) * b.w + (s * n + b.h) * b.h) / (2 * (b.w * b.w + b.h * b.h));
          l.z = Math.min(500, Math.max(5, Math.round(scale * b.z)));
          let [dx, dy] = rot(m * b.w * (l.z / b.z - 1), n * b.h * (l.z / b.z - 1), b.a);
          l.x = Math.round(raw.x + dx);
          l.y = Math.round(raw.y + dy);
        } else {
          l.x = Math.round(raw.x + x - this.drag.x);
          l.y = Math.round(raw.y + y - this.drag.y);
        }
        if (this.snap && type === 'move') {
          if (Math.abs(l.x - 960) < 14) l.x = 960;
          if (Math.abs(l.y - 540) < 14) l.y = 540;
        }
        if (l.keys?.length) this.autoKey();
      },
      autoKey() {
        let l = this.layer;
        let p = pose(l, this.t);
        let f = { time: this.t, ...Object.fromEntries(attrs.map((a) => [a, l[a] ?? p[a]])) };
        l.keys = [...l.keys.filter((o) => Math.abs(o.time - this.t) >= 0.01), f].sort((a, b) => a.time - b.time);
      },
      guides() {
        let g = this.$refs.stage.getContext('2d'),
          u = this.unit();
        g.save();
        g.strokeStyle = '#39c7ff';
        g.lineWidth = 1.5 * u;
        g.fillStyle = 'white';
        if (this.pen) {
          g.beginPath();
          for (let [x, y] of this.pen) {
            g.lineTo(x, y);
            g.fillRect(x - 4 * u, y - 4 * u, 8 * u, 8 * u);
          }
          g.stroke();
        } else if (this.layer && !this.layer.hide && !this.playing) {
          let { x, y, w, h, a } = this.box(this.layer);
          g.translate(x, y);
          g.rotate(a);
          g.strokeRect(-w, -h, w * 2, h * 2);
          if (!this.layer.locked) {
            g.beginPath();
            g.moveTo(0, -h);
            g.lineTo(0, -h - 25 * u);
            g.stroke();
            g.beginPath();
            g.arc(0, -h - 25 * u, 5 * u, 0, tau);
            g.fill();
            g.stroke();
            for (let r of [-w, w])
              for (let s of [-h, h]) {
                g.fillRect(r - 4 * u, s - 4 * u, 8 * u, 8 * u);
                g.strokeRect(r - 4 * u, s - 4 * u, 8 * u, 8 * u);
              }
          }
        }
        g.restore();
      },
      async download(type) {
        if (this.busy) return;
        this.busy = true;
        this.playing = false;
        this.notice = 'Preparing export…';
        this.exportProgress = 0;
        try {
          let result;
          if (type === 'pack' || type === 'loop') {
            const controller = markRaw(new AbortController());
            this.exportController = controller;
            const { signal } = controller;
            const pack = { ...this.documentState(), title: this.title };
            const onProgress = (ratio, label) => {
              this.exportProgress = Math.floor(ratio * 100);
              this.notice = label;
            };
            const isPack = type === 'pack';
            const scene = pack.scenes[pack.idx];
            const blob = isPack
              ? await packScenes(pack, { signal, onProgress })
              : await renderLoop(pack, scene, {
                  signal,
                  onFrame: (n, total) => onProgress(n / total, 'Rendering ' + scene.name),
                });
            signal.throwIfAborted();
            this.exportController = null;
            this.notice = 'Saving…';
            result = await saveBlob(
              blob,
              isPack ? pack.title : pack.title + ' - ' + scene.name,
              isPack ? 'zip' : 'webm'
            );
          } else if (type === 'layer') result = await this.componentPng();
          else
            result = await saveBlob(
              await pngBlob(await renderPng(this, this.scene, this.motion ? this.t / 10 : 0)),
              this.scene.name,
              'png'
            );
          this.notice = result ? 'Exported' : 'Export cancelled';
        } catch (e) {
          this.notice = this.exportController?.signal.aborted ? 'Export cancelled' : errorText(e);
        } finally {
          this.busy = false;
          this.exportController = null;
        }
      },
      paint() {
        let last = 0,
          prev = 0;
        const tick = (n) => {
          this.frameId = requestAnimationFrame(tick);
          if (this.busy && this.mode === 'export') return;
          const stage = this.$refs.stage;
          if (stage && !this.start && !this.$refs.modal.open && n - last > 32) {
            if (this.playing && this.motion) this.t = (this.t + (last ? n - last : 0) / 1000) % 10;
            last = n;
            draw(stage, this.scene, this.k, this.color, this.motion ? this.t / 10 : 0, this.handle, this.safe);
            this.guides();
            if (this.grid) {
              let g = stage.getContext('2d');
              g.fillStyle = '#ffffff44';
              for (let i = 0; i < 1920; i += 60) {
                g.fillRect(i, 0, 1, 1080);
                g.fillRect(0, i, 1920, 1);
              }
            }
          }
          if (n - prev < 180) return;
          prev = n;
          const modal = this.$refs.modal;
          if (modal?.open)
            modal.querySelectorAll('[data-gallery]').forEach((el) => {
              const p = this.gallery[+el.dataset.gallery];
              if (!p || p.kit || el.getBoundingClientRect().top > innerHeight || el.getBoundingClientRect().bottom < 0)
                return;
              if (!p.motion && el.dataset.drawn === String(p.k)) return;
              el.dataset.drawn = String(p.k);
              el.width = 640;
              el.height = 360;
              draw(el, p.scenes[0], p.k, p.color, p.motion ? (n / 10000) % 1 : 0, p.handle);
            });
          this.$el.querySelectorAll('canvas[data-draft],canvas[data-scene]').forEach((el) => {
            if (el.closest('dialog') && !modal?.open) return;
            const p = el.dataset.draft ? this.proposal?.doc : this;
            if (!p) return;
            let s = p.scenes[el.dataset.scene ?? p.idx];
            if (!s || (!el.closest('dialog') && !el.dataset.draft && el.offsetParent === null)) return;
            const width = el.closest('dialog') ? 832 : 352;
            if (el.width !== width) {
              el.width = width;
              el.height = (width * 9) / 16;
            }
            draw(el, s, p.k, p.color, p.motion ? this.t / 10 : 0, p.handle);
          });
        };
        this.frameId = requestAnimationFrame(tick);
      },
    },
    mounted() {
      window.addEventListener('keydown', this.shortcut);
      this.init();
      this.autosaveTimer = setInterval(() => {
        if (
          this.dirty &&
          !this.drag &&
          !this.sending &&
          !this.conflict &&
          !this.$refs.modal?.open &&
          !this.saving &&
          !this.busy &&
          this.title.trim()
        )
          this.persist();
      }, 30000);
    },
    beforeUnmount() {
      window.removeEventListener('keydown', this.shortcut);
      clearInterval(this.autosaveTimer);
      cancelAnimationFrame(this.frameId);
      this.exportController?.abort();
    },
    async beforeRouteLeave() {
      if (this.busy || this.saving) return false;
      if (!this.dirty) return true;
      return (
        (await this.persist()) ||
        confirmDialog({ title: 'Leave without saving?', message: this.status, variant: 'destructive' })
      );
    },
  };
</script>
<template>
  <div class="overlay-editor">
    <div class="starter" v-if="loading">Loading project…</div>
    <div class="starter" v-else-if="error">
      <p>{{ error }}</p>
      <btn @click="back">Back to projects</btn>
    </div>
    <div v-else class="workspace">
      <header>
        <tool label="Projects" @click="back"><arrow-left></arrow-left></tool>
        <b>Overlay Creator</b>
        <small>/</small>
        <input
          class="projectTitle"
          v-model="title"
          maxlength="80"
          @input="
            status = '';
            dirty = true;
          "
        />
        <small role="status">{{ status }}</small>
        <btn v-if="conflict" variant="outline" @click="persist(false, true)">Save a copy</btn>
        <template v-if="!start">
          <tool label="Undo" :disabled="!past.length" @click="undo"><undo-2></undo-2></tool>
          <tool label="Save project" @click="persist(false)"><save></save></tool>
          <btn class="push" variant="outline" @click="open('kit')">
            <library></library>
            Save as kit
          </btn>
          <btn variant="outline" @click="studio">
            <video-icon></video-icon>
            Recording Studio
          </btn>
          <btn variant="outline" @click="begin(true)">
            <sparkles></sparkles>
            Create with AI
          </btn>
          <btn @click="open('export')">
            <download></download>
            Export pack
          </btn>
        </template>
      </header>
      <div v-if="start" class="starter">
        <h1>{{ title }}</h1>
        <p>Choose a starting point for this project.</p>
        <div class="choices">
          <button
            v-for="(n, i) in ['Blank', 'Create with AI', 'Design kits']"
            @click="i === 2 ? browse() : begin(i === 1)"
          >
            <component :is="[icons[1], icons[4], icons[0]][i]" :size="25"></component>
            <h2>{{ n }}</h2>
            <p>
              {{
                [
                  'Build a layout on a transparent canvas.',
                  'Describe a stream and refine it in chat.',
                  'Explore 25 kits or start with one of your own.',
                ][i]
              }}
            </p>
          </button>
        </div>
      </div>
      <main v-show="!start">
        <nav>
          <tool
            v-for="(ic, i) in icons"
            :label="tabs[i]"
            :active="tab === i"
            @click="i === 0 ? browse() : i === 4 ? begin(true) : (tab = i)"
          >
            <component :is="ic"></component>
          </tool>
        </nav>
        <aside :class="{ chat: tab === 4 }">
          <panel :title="tabs[tab]"></panel>
          <template v-if="tab === 4">
            <section>
              <div class="row">
                <sparkles :size="15"></sparkles>
                <b>Creator plan</b>
                <small class="push">Included · No credits</small>
              </div>
              <p>Start a new design or refine this scene. Preview changes before applying.</p>
            </section>
            <div class="thread" ref="thread">
              <chat-message v-for="(msg, i) in messages" :key="i" :message="msg"></chat-message>
              <section v-if="proposal">
                <b>{{ proposal.fresh ? 'New pack' : 'Scene revision' }} · Preview</b>
                <canvas data-draft="yes"></canvas>
                <div class="pair">
                  <btn @click="applyDraft">Apply revision</btn>
                  <btn variant="outline" @click="proposal = null">Discard</btn>
                </div>
              </section>
            </div>
            <section>
              <div class="row">
                <select v-model.number="version">
                  <option v-for="(v, i) in versions" :value="i">{{ i ? 'Version ' + i : 'Original' }}</option>
                </select>
                <btn variant="outline" @click="restore">Restore</btn>
              </div>
              <chat-composer
                :sending="sending"
                v-model="prompt"
                placeholder="Describe your overlay or ask for a revision…"
                @send="send"
              ></chat-composer>
            </section>
          </template>

          <section v-if="tab === 1">
            <btn variant="outline" @click="browse">
              <library></library>
              Design kits
            </btn>
            <p>Front to back · Drag to reorder</p>
            <div
              v-for="(l, i) in scene.layers"
              class="row tile"
              draggable="true"
              @dragstart="from = i"
              @dragover.prevent
              @drop.prevent="order(from, i)"
              :class="{ chosen: i === sel }"
              @click="select(i)"
            >
              <component :is="l.frame ? icons[3] : icons[2]" :size="15"></component>
              <span class="trim">{{ l.name }}</span>
              <tool label="Lock" @click.stop="edit({ locked: !l.locked }, i)">
                <lock v-if="l.locked"></lock>
                <unlock v-else></unlock>
              </tool>
              <tool class="push" label="Visibility" @click.stop="edit({ hide: !l.hide }, i)">
                <eye-off v-if="l.hide"></eye-off>
                <eye v-else></eye>
              </tool>
            </div>
            <div class="pair">
              <btn
                variant="outline"
                v-for="n in ['Text', 'Frame', 'Rectangle', 'Ellipse', 'Polygon', 'Pen']"
                @click="custom(n)"
              >
                + {{ n }}
              </btn>
            </div>
            <btn variant="outline" @click="$refs.file.click()">Import image</btn>
            <input hidden ref="file" type="file" accept="image/png,image/jpeg,image/webp" @change="upload" />
            <btn variant="outline" @click="blank">New blank scene</btn>
            <p>
              {{
                pen
                  ? 'Click points on the canvas. Enter finishes. Esc cancels.'
                  : 'Delete removes · Ctrl+D duplicates · Arrows nudge · Esc deselects'
              }}
            </p>
          </section>
          <section v-if="tab === 2">
            <b>Channel identity</b>
            <input :value="handle" @change="change({ handle: $event.target.value })" />
            <p>Updates the signature across the pack.</p>
            <btn variant="outline" @click="add(false)">Add text layer</btn>
          </section>
          <section v-if="tab === 3">
            <b>Frame presets</b>
            <btn v-for="(n, i) in ['Webcam', 'Chat', 'Alert bar']" variant="outline" @click="add(true, i)">{{ n }}</btn>
            <p>Frames have transparent centers. Place video or chat underneath in OBS.</p>
          </section>
        </aside>
        <article>
          <panel :title="scene.name + '   /   1920 × 1080'">
            <tool label="Grid" :active="grid" @click="grid = !grid"><grid-3x3></grid-3x3></tool>
            <tool label="Snap to center" :active="snap" @click="snap = !snap"><magnet></magnet></tool>
            <tool label="Safe area" :active="safe" @click="safe = !safe"><scan></scan></tool>
            <tool label="Fullscreen" @click="full"><maximize></maximize></tool>
          </panel>
          <div class="well">
            <canvas
              ref="stage"
              id="stage"
              width="1920"
              height="1080"
              @pointerdown="down"
              @pointermove="move"
              @pointerup="drag = null"
              @pointercancel="drag = null"
              @dblclick="focusText"
            ></canvas>
          </div>
          <footer>
            <tool :disabled="!motion" label="Play / pause" @click="playing = !playing">
              <pause v-if="playing && motion"></pause>
              <play v-else></play>
            </tool>
            {{ (motion ? t : 0).toFixed(1) }}s
            <input
              type="range"
              min="0"
              max="10"
              step=".01"
              :disabled="!motion"
              v-model.number="t"
              @input="playing = false"
            />
            10s
            <repeat-2 :size="18"></repeat-2>
            <tool label="Motion tracks" :active="tracks" @click="tracks = !tracks"><rows-3></rows-3></tool>
          </footer>
          <div v-if="tracks" class="tracks">
            <button v-for="(l, i) in scene.layers" class="row" :class="{ chosen: i === sel }" @click="select(i)">
              <span class="trim">{{ l.name }}</span>
              <div class="lane">
                <em v-for="f in l.keys" :style="{ left: f.time * 10 + '%' }">◆</em>
                <i :style="{ left: t * 10 + '%' }"></i>
                {{ l.fx }}
              </div>
            </button>
          </div>
          <div
            v-if="layer && motion"
            class="timeline"
            @click.self="
              playing = false;
              t = (10 * $event.offsetX) / $event.target.clientWidth;
            "
          >
            <button
              v-for="f in layer.keys"
              :style="{ left: f.time * 10 + '%' }"
              @click="
                playing = false;
                t = f.time;
              "
              :title="f.time + ' s'"
            ></button>
            <i :style="{ left: t * 10 + '%' }"></i>
          </div>
          <div v-show="!tracks" class="strip" style="overflow: auto">
            <button
              v-for="(s, i) in scenes"
              class="tile"
              :class="{ chosen: i === idx }"
              @click="
                idx = i;
                sel = -1;
                pen = null;
              "
            >
              <canvas :data-scene="i"></canvas>
              {{ s.name }}
            </button>
          </div>
        </article>
        <aside>
          <panel title="Properties"></panel>
          <section>
            <div class="pair">
              <btn size="sm" :variant="look ? 'outline' : 'secondary'" @click="look = false">Layer</btn>
              <btn size="sm" :variant="look ? 'secondary' : 'outline'" @click="look = true">Design</btn>
            </div>
          </section>
          <template v-if="look || !layer">
            <section>
              <div class="row">
                <b>Appearance</b>
                <select style="width: 130px" class="push" v-model="bgScope">
                  <option :value="false">This scene</option>
                  <option :value="true">All scenes</option>
                </select>
              </div>
              <label>
                Background
                <select :value="bg.mode" @change="setBG({ mode: $event.target.value })">
                  <option>Kit</option>
                  <option>Solid</option>
                  <option>Gradient</option>
                  <option>Image</option>
                  <option>Transparent</option>
                </select>
              </label>
              <template v-if="bg.mode !== 'Transparent'">
                <div class="row">
                  <input
                    aria-label="Background color"
                    type="color"
                    :value="bg.base"
                    @change="setBG({ base: $event.target.value })"
                  />
                  <input
                    aria-label="Background hex"
                    :value="bg.base"
                    @change="/^#[0-9a-f]{6}$/i.test($event.target.value) && setBG({ base: $event.target.value })"
                  />
                  <input
                    v-if="bg.mode === 'Gradient'"
                    type="color"
                    :value="bg.second"
                    @change="setBG({ second: $event.target.value })"
                  />
                </div>
                <input
                  type="file"
                  hidden
                  accept="image/png,image/jpeg,image/webp"
                  ref="bgfile"
                  @change="upload($event, 'bg')"
                />
                <btn variant="outline" @click="$refs.bgfile.click()">
                  {{ bg.src ? 'Replace image' : 'Upload background' }}
                </btn>
                <template v-if="bg.mode === 'Image' && bg.src">
                  <img :src="bg.src" style="height: 70px; width: 100%; object-fit: cover; border-radius: 6px" />
                  <select :value="bg.fit" @change="setBG({ fit: $event.target.value })">
                    <option>Cover</option>
                    <option>Contain</option>
                  </select>
                  <label v-for="a in ['zoom', 'x', 'y']">
                    {{ a }}　{{ bg[a] }}%
                    <input
                      type="range"
                      :min="a === 'zoom' ? 25 : 0"
                      :max="a === 'zoom' ? 250 : 100"
                      :value="bg[a]"
                      @input="setBG({ [a]: +$event.target.value })"
                    />
                  </label>
                  <btn variant="outline" @click="setBG({ src: null, mode: 'Solid' })">Remove image</btn>
                </template>
                <label>
                  Opacity　{{ bg.alpha }}%
                  <input type="range" :value="bg.alpha" @input="setBG({ alpha: +$event.target.value })" />
                </label>
                <label>
                  <input
                    type="checkbox"
                    :checked="bg.pattern ?? bg.mode === 'Kit'"
                    @change="setBG({ pattern: $event.target.checked })"
                  />
                  Kit decorations
                </label>
                <label v-if="bg.pattern ?? bg.mode === 'Kit'">
                  Intensity　{{ bg.amount }}%
                  <input type="range" :value="bg.amount" @input="setBG({ amount: +$event.target.value })" />
                </label>
              </template>
              <btn variant="outline" size="xs" @click="resetBG">Reset background</btn>
            </section>
            <section>
              <b>Source borders</b>
              <div class="row">
                <input
                  aria-label="Frame border"
                  type="color"
                  :value="scene.layers.find((l) => l.border)?.border || color"
                  @change="allFrames({ border: $event.target.value })"
                />
                <label>Width</label>
                <input
                  aria-label="Border width"
                  type="number"
                  min="0"
                  max="48"
                  :value="scene.layers.find((l) => l.borderSize != null)?.borderSize ?? 6"
                  @change="allFrames({ borderSize: Math.max(0, Math.min(48, +$event.target.value)) })"
                />
              </div>
              <btn size="xs" variant="outline" @click="allFrames({ border: null, borderSize: null })">
                Reset borders
              </btn>
            </section>
          </template>
          <section>
            <b>Pack accent</b>
            <div class="row">
              <button
                v-for="c in colors"
                :style="{
                  background: c,
                  width: '25px',
                  height: '25px',
                  borderRadius: '50%',
                  outline: color === c ? '2px solid white' : '',
                  outlineOffset: '2px',
                }"
                :title="c"
                @click="change({ color: c })"
              ></button>
              <input type="color" :value="color" @change="change({ color: $event.target.value })" />
              <small>{{ color }}</small>
            </div>
            <div class="row">
              <btn
                v-for="(n, i) in ['Static', 'Animated']"
                class="flex-1"
                :variant="motion === !!i ? 'default' : 'outline'"
                @click="
                  change({ motion: !!i });
                  playing = false;
                "
              >
                {{ n }}
              </btn>
            </div>
            <label v-if="motion">
              Decoration speed
              <select :value="bg.speed" @change="setBG({ speed: +$event.target.value })">
                <option value="1">1× · 10 seconds</option>
                <option value="2">2× · 5 seconds</option>
                <option value="4">4× · 2.5 seconds</option>
              </select>
            </label>
          </section>
          <template v-if="!look">
            <section v-if="layer">
              <div class="row">
                <b class="trim">{{ layer.name }}</b>
                <tool label="Duplicate" @click="duplicate"><copy></copy></tool>
                <tool label="Delete" :disabled="layer.locked" @click="remove"><trash-2></trash-2></tool>
                <tool class="push" label="Layers" @click="tab = 1"><layers></layers></tool>
              </div>
              <div class="pair" v-if="!layer.locked">
                <btn size="xs" variant="outline" @click="align('x')">Center X</btn>
                <btn size="xs" variant="outline" @click="align('y')">Center Y</btn>
              </div>
              <p v-if="layer.locked">Unlock in Layers to edit.</p>
              <fieldset v-else style="display: grid; gap: 9px">
                <input
                  :value="layer.name"
                  title="Layer name"
                  placeholder="Layer name"
                  @change="edit({ name: $event.target.value })"
                />
                <input
                  v-if="!layer.kind"
                  ref="text"
                  :value="layer.txt"
                  @change="edit({ txt: $event.target.value })"
                  maxlength="120"
                />
                <div class="row">
                  <label v-for="a in ['x', 'y']">
                    {{ a.toUpperCase() }}
                    <input type="number" :value="layer[a]" @change="edit({ [a]: +$event.target.value })" />
                  </label>
                </div>
                <label>
                  Scale · {{ layer.z }}%
                  <input type="range" min="5" max="500" :value="layer.z" @input="edit({ z: +$event.target.value })" />
                </label>
                <div class="pair">
                  <label v-for="a in fields">
                    {{ a === 'frame' ? 'Width' : a === 'h' ? 'Height' : a }}
                    <input type="number" :value="layer[a] ?? defaults[a]" @change="num(a, $event.target.value)" />
                  </label>
                </div>
                <div v-if="layer.frame" class="pair">
                  <label v-for="(label, key) in { ink: 'Accent', border: 'Border', textColor: 'Text', fill: 'Plate' }">
                    {{ label }}
                    <div class="row">
                      <input
                        type="color"
                        :aria-label="label"
                        :value="layer[key] || (key === 'textColor' ? '#ffffff' : key === 'fill' ? '#11141a' : color)"
                        @change="edit({ [key]: $event.target.value })"
                      />
                      <button @click="edit({ [key]: null })">Reset</button>
                    </div>
                  </label>
                  <label>
                    Border width
                    <input
                      type="number"
                      min="0"
                      max="48"
                      :value="layer.borderSize ?? layer.stroke"
                      @change="edit({ borderSize: Math.min(48, Math.max(0, +$event.target.value)) })"
                    />
                  </label>
                </div>
                <template v-else-if="layer.kind === 'Image'">
                  <input
                    hidden
                    type="file"
                    ref="swap"
                    @change="upload($event, 'swap')"
                    accept="image/png,image/jpeg,image/webp"
                  />
                  <btn @click="$refs.swap.click()">Replace image</btn>
                </template>
                <template v-else>
                  <div class="row">
                    <label>Fill</label>
                    <input type="color" :value="layer.ink || color" @change="edit({ ink: $event.target.value })" />
                    <label>Stroke</label>
                    <input
                      type="color"
                      :value="layer.edge || '#090c20'"
                      @change="edit({ edge: $event.target.value })"
                    />
                    <btn size="xs" variant="outline" @click="edit({ ink: null })">Link</btn>
                  </div>
                </template>
                <select
                  v-if="layer.frame"
                  :value="layer.style || 'Notched'"
                  @change="edit({ style: $event.target.value })"
                >
                  <option>Signature</option>
                  <option>Notched</option>
                  <option>Round</option>
                  <option>Clean</option>
                </select>
                <label v-if="layer.frame">
                  <input type="checkbox" :checked="!layer.noPlate" @change="edit({ noPlate: !layer.noPlate })" />
                  Show caption
                </label>
                <select
                  v-if="!layer.kind"
                  :value="layer.font || 'Arial Black'"
                  @change="edit({ font: $event.target.value, fontOverride: $event.target.value })"
                >
                  <option>Arial Black</option>
                  <option>Impact</option>
                  <option>Georgia</option>
                  <option>Consolas</option>
                  <option>Segoe UI</option>
                </select>
                <label v-if="motion">
                  Motion
                  <select :value="layer.fx" @change="edit({ fx: $event.target.value })">
                    <option>Float</option>
                    <option>Pulse</option>
                    <option>Still</option>
                  </select>
                </label>
                <template v-if="motion">
                  <div class="row">
                    <btn variant="outline" @click="key">◆ {{ atKey ? 'Update' : 'Set' }} key</btn>
                    <btn variant="outline" :disabled="!atKey" @click="delKey">Remove</btn>
                  </div>
                  <select :value="layer.ease || 'Smooth'" @change="edit({ ease: $event.target.value })">
                    <option>Smooth</option>
                    <option>Linear</option>
                    <option>Hold</option>
                  </select>
                  <p>Pause, position, set a key. Seek and repeat. Keys store position, scale, angle and opacity.</p>
                </template>
              </fieldset>
            </section>
            <section v-else>
              <p>Select a layer or add one from Layers.</p>
              <btn @click="tab = 1">Show layers</btn>
            </section>
          </template>
          <section>
            <b>Scene</b>
            <input
              :value="scene.name"
              @change="
                save();
                scene.name = $event.target.value;
              "
            />
            <div class="pair">
              <btn variant="outline" size="xs" @click="duplicateScene">Duplicate</btn>
              <btn variant="outline" size="xs" :disabled="scenes.length === 1" @click="removeScene">Remove</btn>
            </div>
          </section>
        </aside>
      </main>
    </div>
    <dialog @cancel="busy && $event.preventDefault()" ref="modal">
      <section>
        <div class="row">
          <h2>{{ mode === 'gallery' ? 'Design kits' : mode === 'kit' ? 'Save as design kit' : 'Export ' + title }}</h2>
          <tool :disabled="busy" class="push" label="Close" @click="$refs.modal.close()"><x></x></tool>
        </div>
        <template v-if="mode === 'gallery'">
          <div class="row">
            <small>{{ title }}</small>
            <input class="push" style="width: 220px" v-model="kitSearch" placeholder="Search design kits" />
          </div>
          <div class="row cats">
            <button
              v-for="c in ['All', ...groups, 'My kits']"
              :class="{ chosen: category === c }"
              @click="
                category = c;
                pending = null;
                kitSearch = '';
              "
            >
              {{ c }}
            </button>
          </div>
          <div v-if="pending" class="row">
            <b>Replace current scenes with {{ pending.name }}?</b>
            <btn class="push" variant="outline" @click="pending = null">Cancel</btn>
            <btn
              v-if="!pending.kit"
              variant="outline"
              @click="
                styleKit(pending.k);
                $refs.modal.close();
              "
            >
              Style only
            </btn>
            <btn @click="useKit(pending)">Replace scenes</btn>
          </div>
          <div class="gallery" :key="category">
            <div
              role="button"
              tabindex="0"
              @keydown.enter.self="choose(item)"
              v-for="(item, i) in gallery"
              class="card"
              @click="choose(item)"
            >
              <img v-if="item.kit" :src="item.thumbnail" />
              <canvas v-else :data-gallery="i"></canvas>
              <div class="row">
                <b>{{ item.name }}</b>
                <small class="push">{{ item.kit ? 'My kit' : item.motion ? '▶  Motion' : group(item.k) }}</small>
              </div>
              <tool v-if="item.kit" label="Delete kit" @click.stop="removeKit(item)"><trash-2 /></tool>
              <p v-else>{{ kits[item.k].genre }}　·　{{ item.scenes.length }} scenes</p>
            </div>
            <p v-if="!gallery.length">
              {{
                category === 'My kits'
                  ? 'Choose Save as kit in the editor to add a reusable design.'
                  : 'No matching kits.'
              }}
            </p>
          </div>
        </template>
        <template v-else-if="mode === 'kit'">
          <canvas :data-scene="idx"></canvas>
          <input maxlength="80" v-model="kitTitle" />
          <p>Save all {{ scenes.length }} scenes, layers, motion and imported images as an independent template.</p>
          <btn :disabled="!kitTitle.trim()" @click="persist(true)">Save kit</btn>
        </template>
        <template v-else>
          <btn :disabled="busy" @click="download('pack')">
            <download />
            Download entire pack (.zip)
          </btn>
          <p>
            {{ scenes.length }} PNGs{{ motion ? ' + ' + scenes.length + ' animated WebMs' : '' }} · OBS scene collection
            and setup guide
          </p>
          <p>Extract the ZIP, then use Scene Collection → Import in OBS. Add captures below the overlay.</p>
          <template v-if="exportController">
            <progress class="w-full" aria-label="Export progress" :value="exportProgress" max="100"></progress>
            <div class="row">
              <small>{{ exportProgress }}%</small>
              <btn
                class="push"
                variant="outline"
                :disabled="exportController.signal.aborted"
                @click="exportController.abort()"
              >
                Cancel export
              </btn>
            </div>
          </template>
          <template v-else>
            <canvas :data-scene="idx"></canvas>
            <b>{{ scene.name }} · 1920 × 1080</b>
            <btn v-if="motion" variant="outline" :disabled="busy" @click="download('loop')">Export animated WebM</btn>
            <small v-if="motion">10 seconds · 30 fps · VP9 with alpha</small>
            <btn variant="outline" :disabled="busy" @click="download('png')">Download scene PNG</btn>
            <btn v-if="layer && !layer.hide" variant="outline" :disabled="busy" @click="download('layer')">
              Download selected layer PNG
            </btn>
          </template>
        </template>
        <p role="status" v-if="notice">{{ notice }}</p>
      </section>
    </dialog>
  </div>
</template>
<style scoped>
  .overlay-editor {
    background: var(--canvas);
    color: var(--fg);
    font:
      13px 'Segoe UI',
      sans-serif;
    height: 100%;
    width: 100%;
    overflow: auto;
  }
  header,
  footer,
  .row,
  nav,
  main {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  header,
  footer {
    padding: 0 16px;
    height: 52px;
    background: var(--panel);
    border-bottom: 1px solid var(--line);
  }
  small,
  p,
  label {
    color: var(--fg-muted);
    font-size: 12px;
  }
  main {
    align-items: stretch;
    height: calc(100% - 52px);
    min-height: 680px;
    gap: 0;
  }
  aside,
  nav {
    background: var(--panel);
    border-right: 1px solid var(--line);
    overflow: auto;
  }
  nav {
    flex-direction: column;
    padding: 10px 6px;
  }
  aside {
    width: clamp(210px, 17vw, 256px);
  }
  aside:last-child {
    width: clamp(258px, 21vw, 320px);
    border-left: 1px solid var(--line);
  }
  section {
    padding: 15px;
    border-bottom: 1px solid var(--line);
    display: grid;
    gap: 12px;
  }
  article {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .well {
    flex: 1;
    display: grid;
    place-items: center;
    background: radial-gradient(#ffffff0c 1px, transparent 1px) 0 0/16px 16px;
  }
  canvas {
    display: block;
    width: 100%;
    background: repeating-conic-gradient(#1d212a 0 25%, #262c37 0 50%) 0/16px 16px;
    border-radius: 5px;
  }
  #stage {
    width: min(94%, calc((100vh - 300px) * 1.7778));
    cursor: move;
    box-shadow: 0 8px 36px #0006;
  }
  .tile {
    padding: 6px;
    text-align: left;
    border-radius: 8px;
    border: 1px solid transparent;
    cursor: pointer;
  }
  .tile:hover {
    background: var(--surface-hover);
  }
  .chosen {
    border-color: var(--brand);
    background: var(--brand-soft);
    color: var(--brand);
  }
  .tile canvas {
    width: 44%;
  }
  input,
  textarea,
  select {
    background: var(--surface-raised);
    border: 1px solid var(--line);
    padding: 7px;
    border-radius: 7px;
    width: 100%;
    min-width: 0;
    accent-color: var(--brand);
  }
  input[type='color'] {
    width: 32px;
    padding: 2px;
  }
  button {
    cursor: pointer;
  }
  footer {
    height: 44px;
    background: transparent;
    font-size: 12px;
  }
  dialog {
    margin: auto;
    width: 510px;
    background: var(--panel);
    color: var(--fg);
    padding: 10px;
    border-radius: 16px;
    border: 1px solid var(--line-strong);
  }
  dialog::backdrop {
    background: #03050ac9;
  }
  h2 {
    font-size: 18px;
    font-weight: 600;
  }
  p {
    line-height: 1.6;
  }
  .push {
    margin-left: auto;
  }
  .strip {
    display: flex;
    gap: 10px;
    padding: 12px;
    background: var(--panel);
  }
  .strip button {
    flex: 1;
    font-size: 12px;
  }
  .strip canvas {
    width: 100%;
    margin-bottom: 6px;
  }
  b {
    font-weight: 600;
  }
  section {
    padding: 12px;
    gap: 9px;
  }
  aside {
    scrollbar-width: thin;
  }
  #stage {
    touch-action: none;
    width: min(93%, calc((100vh - 340px) * 1.7778));
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }
  .pair > * {
    min-width: 0;
  }
  .timeline {
    position: relative;
    height: 25px;
    margin: 0 25px;
    background: repeating-linear-gradient(90deg, #1a202a 0 calc(10% - 1px), #414958 calc(10% - 1px) 10%);
    border-radius: 4px;
  }
  .timeline button {
    position: absolute;
    top: 6px;
    transform: translateX(-50%) rotate(45deg);
    background: var(--brand);
    width: 12px;
    height: 12px;
  }
  .timeline i {
    height: 100%;
    position: absolute;
    background: white;
    width: 1px;
    pointer-events: none;
  }
  .trim {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }
  .row {
    gap: 6px;
  }
  input[type='checkbox'] {
    width: auto;
  }
  #stage:fullscreen {
    object-fit: contain;
    width: 100%;
    height: 100%;
  }
  button:disabled {
    opacity: 0.4;
  }
  .chat {
    display: flex;
    flex-direction: column;
    width: clamp(300px, 25vw, 400px);
    background: var(--surface);
  }
  .thread {
    flex: 1;
    overflow: auto;
    padding: 12px;
  }
  .chat section {
    display: block;
  }
  .chat section > * + * {
    margin-top: 10px;
  }
  .chat textarea {
    background: transparent;
    border: none;
  }
  h1 {
    font-weight: 600;
    font-size: 25px;
    letter-spacing: -0.7px;
  }
  .card {
    overflow: hidden;
    text-align: left;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 12px;
  }
  .card:hover {
    border-color: var(--brand);
    background: var(--surface-raised);
  }
  .card canvas {
    border-radius: 0;
    background: radial-gradient(ellipse at 50% 0%, #293042, #090b12), #090c12;
    aspect-ratio: 16/9;
  }
  .card .row {
    padding: 13px 14px;
  }
  .card p {
    margin: -8px 14px 12px;
  }
  .projectTitle {
    width: 170px;
    background: none;
    border: none;
  }
  .tracks {
    height: 144px;
    overflow: auto;
    padding: 6px;
  }
  .tracks button {
    width: 100%;
    height: 32px;
    text-align: left;
    padding: 4px 10px;
  }
  .lane {
    position: relative;
    width: 76%;
    background: #16344a;
    color: #83cef3;
    border-radius: 4px;
    font-size: 11px;
    padding: 4px;
  }
  .lane em,
  .lane i {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .lane i {
    border-left: 1px solid white;
  }
  aside section {
    gap: 8px;
  }
  aside input,
  aside select {
    padding: 6px 9px;
    border: 1px solid var(--line-subtle);
    font-size: 12px;
  }
  aside .tile {
    padding: 3px 6px;
  }
  .tile.chosen {
    border-color: transparent;
  }
  aside label {
    text-transform: capitalize;
  }
  .strip {
    gap: 2px;
  }
  .strip button {
    min-width: 76px;
    font-size: 11px;
  }
  .strip canvas {
    aspect-ratio: 16/9;
  }
  .well {
    min-height: 0;
  }
  #stage {
    max-height: 100%;
    object-fit: contain;
  }
  .overlay-editor main {
    min-height: 610px;
  }
  header {
    gap: 6px;
  }
  header button {
    font-size: 12px !important;
  }
  .row .trim {
    min-width: 0;
  }
  aside section {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 1250px) {
    header b,
    header small {
      display: none;
    }
  }
  .starter {
    text-align: center;
    max-width: 940px;
    margin: auto;
    padding: 13vh 20px;
  }
  .starter > p {
    margin: 8px auto 32px;
    font-size: 14px;
  }
  .choices,
  .gallery {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }
  .choices button {
    padding: 26px;
    background: var(--panel);
    text-align: left;
    border-radius: 14px;
    border: 1px solid var(--line);
  }
  .choices svg {
    color: var(--brand);
    margin-bottom: 25px;
  }
  .choices p {
    margin-top: 7px;
    font-size: 13px;
  }
  .choices button:hover {
    border-color: var(--brand);
    background: var(--surface);
  }
  dialog:has(.gallery) {
    width: min(1320px, 94vw);
    max-height: 94vh;
  }
  dialog:has(.gallery) > section {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .gallery {
    overflow: auto;
    max-height: calc(92vh - 195px);
    padding-right: 8px;
    scrollbar-width: thin;
  }
  .gallery .card {
    flex: none;
  }
  .cats button {
    padding: 8px 12px;
    border-radius: 7px;
    color: var(--fg-muted);
    font-weight: 500;
  }
  .cats button:hover {
    background: var(--surface-hover);
  }
  .cats .chosen {
    color: var(--brand);
  }
  .strip {
    height: 116px;
    flex: none;
    align-items: start;
    justify-content: flex-start;
    padding: 9px 12px;
    scrollbar-width: thin;
  }
  .strip button {
    flex: 0 0 clamp(100px, 8vw, 136px);
    font-size: 11px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .strip button canvas {
    height: auto;
    width: 100%;
    aspect-ratio: 16/9;
  }
  .well {
    container-type: size;
  }
  #stage {
    width: min(94cqw, 165cqh);
    height: auto;
    aspect-ratio: 16/9;
  }
  #stage:fullscreen {
    width: 100%;
    height: 100%;
  }
  .overlay-editor main {
    min-height: 510px;
  }
  aside:last-child {
    min-width: 280px;
  }
  .projectTitle {
    width: 145px;
  }
  aside label {
    font-size: 12px;
  }
  .pair label input {
    margin-top: 3px;
  }
  .pair button {
    font-size: 11px;
  }
  .timeline {
    flex: none;
  }
  aside input[type='color'] {
    padding: 1px;
    background: transparent;
    width: 34px;
    min-width: 34px;
    height: 28px;
  }
  aside input[type='range'] {
    height: 20px;
  }
  dialog form input {
    margin-top: 8px;
  }
  main article {
    background: var(--canvas);
  }
  .gallery .card canvas {
    background: #222732;
  }
  @media (max-width: 1280px) {
    header {
      gap: 3px;
      padding: 0 8px;
    }
    .projectTitle {
      width: 110px;
    }
    header button {
      padding-inline: 7px !important;
    }
    .strip {
      height: 100px;
    }
    .gallery {
      gap: 10px;
    }
    .cats button {
      padding: 6px 9px;
    }
  }
  .workspace {
    height: 100%;
  }
  dialog {
    margin: auto;
  }
  .card {
    cursor: pointer;
  }
  .card img {
    width: 100%;
    border-radius: 6px;
  }
  header small {
    max-width: 200px;
    overflow: auto;
    max-height: 48px;
  }
</style>
