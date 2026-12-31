import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import NM from 'gi://NM';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import UPower from 'gi://UPowerGlib';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';

import {BoutonGsr, gsrInstalle} from './gsrButton.js';

const COLORS = {perf: '#89b4fa', network: '#a6e3a1', sound: '#fab387', battery: '#cba6f7'};
const INTERVAL = 3;

const PALETTE_FILE = GLib.build_filenamev([GLib.get_user_config_dir(), 'violette', 'accord.json']);

function colorOf(role) {
    const key = {network: 'reseau', sound: 'son', battery: 'batterie'}[role] ?? role;
    try {
        return JSON.parse(readFile(PALETTE_FILE)).barre[key] ?? COLORS[role];
    } catch {
        return COLORS[role];
    }
}

const paint = (label, role) => {
    label.style = `color: ${colorOf(role)}; padding: 0 4px;`;
};

const makeLabel = role => {
    const label = new St.Label({
        y_align: Clutter.ActorAlign.CENTER,
    });
    paint(label, role);
    label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
    return label;
};

function shortName(model) {
    const family = ['Xbox', 'DualSense', 'DualShock']
        .find(f => new RegExp(f, 'i').test(model ?? ''));
    if (family)
        return family;
    if (/^(wireless )?controller$/i.test(model ?? ''))
        return 'Controller';
    const name = (model ?? '')
        .replace(/^(Logitech|Sony|Microsoft|Razer|Corsair|SteelSeries)\s+/i, '')
        .replace(/(\s+(Wireless|Bluetooth|Gaming|Controller|Mouse|Keyboard|Headset))+$/i, '')
        .replace(/\s+PLUS\b/i, '+')
        .trim() || 'Device';
    return name.length > 16 ? `${name.slice(0, 15)}…` : name;
}

const readFile = path =>
    new TextDecoder().decode(GLib.file_get_contents(path)[1]);

function findCpuSensor() {
    for (let i = 0; i < 32; i++) {
        const directory = `/sys/class/hwmon/hwmon${i}`;
        try {
            if (['k10temp', 'coretemp'].includes(readFile(`${directory}/name`).trim()))
                return `${directory}/temp1_input`;
        } catch {}
    }
    return null;
}

export default class PanelInfo extends Extension {
    enable() {
        this._cancellable = new Gio.Cancellable();
        this._previousCpu = null;
        this._gpu = '';
        this._gpuProcess = null;
        this._sensor = findCpuSensor();
        this._monitor = Gio.File.new_for_path(PALETTE_FILE).monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', () => this._repaint());

        this._button = new PanelMenu.Button(0.0, 'Info', true);
        this._button.remove_style_class_name('panel-button');
        this._button.set({reactive: false, can_focus: false, track_hover: false});
        const box = new St.BoxLayout();
        this._batteryBox = new St.BoxLayout({style: 'spacing: 10px;'});
        this._devices = this._makePill(this._batteryBox, 'solaar.desktop');
        this._devices.hide();
        this._perf = makeLabel('perf');
        box.add_child(this._devices);
        box.add_child(this._makePill(this._perf, 'net.nokyan.Resources.desktop'));
        this._button.add_child(box);
        Main.panel.addToStatusArea(this.uuid, this._button, 0, 'right');
        this._reposition();
        Main.panel._rightBox.connectObject('child-added', () => this._reposition(), this);
        this._gsr = gsrInstalle() ? new BoutonGsr(`${this.uuid}-gsr`) : null;
        this._measure();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, INTERVAL, () => {
            this._measure();
            return GLib.SOURCE_CONTINUE;
        });

        this._batteries = new Map();
        this._upower = UPower.Client.new();
        this._upower.connectObject(
            'device-added', (_c, device) => this._addBattery(device),
            'device-removed', (_c, path) => this._removeBattery(path), this);
        for (const device of this._upower.get_devices())
            this._addBattery(device);

        let attempts = 0;
        this._startupTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            const qs = Main.panel.statusArea.quickSettings;
            if (qs?._volumeOutput && qs._network !== undefined) {
                this._addSound(qs._volumeOutput);
                if (qs._network)
                    this._addNetwork(qs._network);
            } else if (++attempts < 20) {
                return GLib.SOURCE_CONTINUE;
            }
            this._startupTimer = null;
            return GLib.SOURCE_REMOVE;
        });
    }

    _repaint() {
        const labels = [[this._perf, 'perf'], [this._soundLabel, 'sound'], [this._networkLabel, 'network'],
            ...[...this._batteries.values()].map(({label}) => [label, 'battery'])];
        for (const [label, role] of labels) {
            if (label)
                paint(label, role);
        }
    }

    _makePill(child, application) {
        const pill = new St.Button({
            style_class: 'panel-button',
            style: 'padding: 0 8px;',
            child,
            can_focus: true,
        });
        pill.connect('clicked', () => {
            Main.overview.hide();
            Shell.AppSystem.get_default().lookup_app(application)?.activate();
        });
        return pill;
    }

    _reposition() {
        if (this._button)
            Main.panel._rightBox.set_child_at_index(this._button.container, 0);
    }

    _measure() {
        const c = readFile('/proc/stat').split('\n')[0].trim().split(/\s+/).slice(1, 9).map(Number);
        const total = c.reduce((a, b) => a + b, 0);
        const idle = c[3] + c[4];
        let cpu = 0;
        if (this._previousCpu && total > this._previousCpu.total)
            cpu = 100 * (1 - (idle - this._previousCpu.idle) / (total - this._previousCpu.total));
        this._previousCpu = {total, idle};

        const memory = readFile('/proc/meminfo');
        const field = name => Number(memory.match(new RegExp(`^${name}:\\s+(\\d+)`, 'm'))[1]);
        const ram = 100 * (1 - field('MemAvailable') / field('MemTotal'));

        const temperature = this._sensor
            ? ` ${Math.round(Number(readFile(this._sensor)) / 1000)}°` : '';

        this._perf.text = `CPU ${Math.round(cpu)}%${temperature}  RAM ${Math.round(ram)}%${this._gpu}`;
        if (!this._gpuProcess)
            this._followGpu();
    }

    _followGpu() {
        if (!GLib.find_program_in_path('nvidia-smi'))
            return;
        this._gpuProcess = Gio.Subprocess.new(
            ['nvidia-smi', '--query-gpu=utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits',
                `--loop=${INTERVAL}`],
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        this._readGpu(new Gio.DataInputStream({base_stream: this._gpuProcess.get_stdout_pipe()}));
    }

    _readGpu(stream) {
        stream.read_line_async(GLib.PRIORITY_DEFAULT, this._cancellable, (_stream, result) => {
            try {
                const [line] = stream.read_line_finish_utf8(result);
                if (line === null) {
                    this._gpu = '';
                    this._gpuProcess = null;
                    return;
                }
                const [usage, temperature] = line.split(',').map(v => v.trim());
                if (temperature !== undefined)
                    this._gpu = `  GPU ${usage}% ${temperature}°`;
                this._readGpu(stream);
            } catch (e) {
                if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    console.warn(`Panel info (GPU): ${e.message}`);
            }
        });
    }

    _addBattery(device) {
        if (device.power_supply || device.kind === UPower.DeviceKind.LINE_POWER)
            return;
        const path = device.get_object_path();
        if (this._batteries.has(path))
            return;
        const block = new St.BoxLayout();
        const icon = new St.Icon({style_class: 'system-status-icon'});
        const label = makeLabel('battery');
        block.add_child(icon);
        block.add_child(label);
        this._batteryBox.add_child(block);

        const refresh = () => {
            block.visible = device.is_present && device.percentage > 0;
            icon.icon_name = device.icon_name || 'battery-symbolic';
            this._labelBatteries();
        };
        this._batteries.set(path, {device, block, label});
        device.connectObject('notify', refresh, this);
        refresh();
    }

    _labelBatteries() {
        const visible = [...this._batteries.values()].filter(b => b.block.visible);
        this._devices.set({
            visible: visible.length > 0,
            reactive: visible.some(b => /^Logitech/i.test(b.device.model ?? '')),
        });
        const names = visible.map(b => shortName(b.device.model));
        const ranks = new Map();
        visible.forEach(({device, label}, i) => {
            const name = names[i];
            const rank = (ranks.get(name) ?? 0) + 1;
            ranks.set(name, rank);
            const suffix = names.filter(n => n === name).length > 1 ? ` ${rank}` : '';
            label.text = `${name}${suffix} ${Math.round(device.percentage)}%`;
        });
    }

    _removeBattery(path) {
        const battery = this._batteries.get(path);
        if (!battery)
            return;
        battery.device.disconnectObject(this);
        battery.block.destroy();
        this._batteries.delete(path);
        this._labelBatteries();
    }

    _addSound(indicator) {
        this._soundIndicator = indicator;
        this._soundLabel = makeLabel('sound');
        indicator.add_child(this._soundLabel);
        this._mixer = Volume.getMixerControl();
        this._mixer.connectObject(
            'state-changed', () => this._followSink(),
            'default-sink-changed', () => this._followSink(), this);
        this._followSink();
    }

    _followSink() {
        this._sink?.disconnectObject(this);
        this._sink = this._mixer.get_default_sink();
        this._sink?.connectObject(
            'notify::volume', () => this._showVolume(),
            'notify::is-muted', () => this._showVolume(), this);
        this._showVolume();
    }

    _showVolume() {
        if (!this._sink) {
            this._soundLabel.text = '';
            return;
        }
        const percent = Math.round(100 * this._sink.volume / this._mixer.get_vol_max_norm());
        this._soundLabel.text = this._sink.is_muted ? 'Muted' : `${percent}%`;
    }

    _addNetwork(indicator) {
        this._networkLabel = makeLabel('network');
        indicator.add_child(this._networkLabel);
        NM.Client.new_async(this._cancellable, (_o, result) => {
            try {
                this._nm = NM.Client.new_finish(result);
            } catch (e) {
                if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    console.warn(`Panel info (network): ${e.message}`);
                return;
            }
            this._nm.connectObject('notify::primary-connection', () => this._showNetwork(), this);
            this._showNetwork();
        });
    }

    _showNetwork() {
        const connection = this._nm.primary_connection;
        if (!connection)
            this._networkLabel.text = 'Offline';
        else if (connection.get_connection_type() === '802-3-ethernet')
            this._networkLabel.text = 'Ethernet';
        else
            this._networkLabel.text = connection.get_id();
    }

    disable() {
        this._cancellable.cancel();
        this._gpuProcess?.force_exit();
        this._gpuProcess = null;
        this._monitor.cancel();
        this._monitor = null;
        this._gsr?.destroy();
        this._gsr = null;
        Main.panel._rightBox.disconnectObject(this);
        this._upower?.disconnectObject(this);
        for (const path of [...this._batteries.keys()])
            this._removeBattery(path);
        this._upower = null;
        if (this._timer)
            GLib.source_remove(this._timer);
        if (this._startupTimer)
            GLib.source_remove(this._startupTimer);
        this._mixer?.disconnectObject(this);
        this._sink?.disconnectObject(this);
        this._nm?.disconnectObject(this);
        this._soundLabel?.destroy();
        this._networkLabel?.destroy();
        this._button?.destroy();
        this._soundIndicator?._syncIndicatorsVisible();
        this._timer = this._startupTimer = this._mixer = this._sink = this._nm = null;
        this._batteryBox = this._soundLabel = this._networkLabel = this._button = this._devices = this._perf = this._soundIndicator = null;
    }
}
