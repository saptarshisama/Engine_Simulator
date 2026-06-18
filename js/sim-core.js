/* ============================================================================
 * sim-core.js — shared simulation utilities for all engine modules.
 *
 * Loaded as a CLASSIC script (no ES module) so engine files work straight from
 * the file:// protocol with no local server, matching the project's design.
 * Everything is attached to window.SimCore.
 *
 * Provides:
 *   - SimCore.Dyno        : realistic swept-curve dynamometer graph
 *   - SimCore.themeGUI    : restyle a lil-gui instance to the CRT theme
 *   - SimCore.makeRenderer: standard WebGLRenderer + resize wiring
 * ==========================================================================*/
(function (global) {
    'use strict';

    /* CRT palette shared with css/style.css */
    const THEME = {
        green: '#33ff00',
        greenDim: '#1ea300',
        greenDark: '#0d2200',
        grid: '#0a1a00',
        torque: '#ffaa00',
        power: '#00d0ff',
        redline: '#ff3344',
        bg: 'rgba(0,0,0,0.0)',
        font: "13px 'Courier New', monospace",
    };

    /* ------------------------------------------------------------------
     * Realistic torque model.
     *
     * Real engines do NOT have a symmetric parabola. Torque climbs from idle,
     * peaks at peakTorqueRPM, then falls off toward the redline. We model this
     * with two asymmetric quadratics joined at the peak, normalised so the peak
     * equals exactly peakTorque. `lowFrac`/`highFrac` set how much torque is
     * retained at idle and at redline respectively.
     *
     * spec = {
     *   idleRPM, peakTorqueRPM, redlineRPM,
     *   peakTorque,            // lb-ft (or N·m label-only; units are cosmetic)
     *   lowFrac  = 0.55,       // fraction of peak torque at idle
     *   highFrac = 0.70,       // fraction of peak torque at redline
     *   torqueUnit = 'lb-ft',
     *   powerUnit  = 'HP',
     * }
     * ------------------------------------------------------------------ */
    function torqueAt(spec, rpm) {
        if (rpm < spec.idleRPM * 0.4) return 0;
        const peak = spec.peakTorque;
        const lo = spec.lowFrac ?? 0.55;
        const hi = spec.highFrac ?? 0.70;
        const pk = spec.peakTorqueRPM;

        let frac;
        if (rpm <= pk) {
            // rising flank: lo at idle -> 1.0 at peak
            const t = (rpm - spec.idleRPM) / Math.max(1, pk - spec.idleRPM);
            const tc = Math.max(0, Math.min(1, t));
            frac = lo + (1 - lo) * (1 - (1 - tc) * (1 - tc)); // ease-out quad
        } else {
            // falling flank: 1.0 at peak -> hi at redline (then keeps dropping past redline)
            const t = (rpm - pk) / Math.max(1, spec.redlineRPM - pk);
            const tc = Math.max(0, t);
            frac = 1 - (1 - hi) * tc * tc; // accelerating drop
        }
        return Math.max(0, peak * frac);
    }

    function powerAt(spec, rpm) {
        // HP = torque(lb-ft) * rpm / 5252. For metric specs the label changes but
        // the constant stays; specs are tuned in lb-ft so the 5252 crossover holds.
        return (torqueAt(spec, rpm) * rpm) / 5252;
    }

    class Dyno {
        /**
         * @param {string} canvasId
         * @param {object} spec  torque-model spec (see torqueAt)
         */
        constructor(canvasId, spec) {
            this.canvas = document.getElementById(canvasId);
            if (!this.canvas) {
                console.error(`Dyno: canvas '${canvasId}' not found`);
                return;
            }
            this.ctx = this.canvas.getContext('2d');
            this.spec = Object.assign(
                { lowFrac: 0.55, highFrac: 0.70, torqueUnit: 'lb-ft', powerUnit: 'HP' },
                spec
            );
            this._resize();

            // Pre-compute the full swept curve once; it's static for a given spec.
            this._buildCurve();
            // Smoothed needle so the marker eases toward the live RPM.
            this.curRPM = spec.idleRPM || 0;

            global.addEventListener('resize', () => this._resize());
        }

        _resize() {
            if (!this.canvas) return;
            const dpr = global.devicePixelRatio || 1;
            const w = this.canvas.offsetWidth, h = this.canvas.offsetHeight;
            this.canvas.width = w * dpr;
            this.canvas.height = h * dpr;
            this.w = w; this.h = h;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        _buildCurve() {
            const s = this.spec;
            const max = s.redlineRPM * 1.05;
            const N = 120;
            this.curve = [];
            let maxT = 0, maxP = 0;
            for (let i = 0; i <= N; i++) {
                const rpm = (i / N) * max;
                const t = torqueAt(s, rpm);
                const p = powerAt(s, rpm);
                this.curve.push({ rpm, t, p });
                if (t > maxT) maxT = t;
                if (p > maxP) maxP = p;
            }
            this.maxRPM = max;
            // Independent axes, each padded ~12%, so HP & torque truly cross at 5252.
            this.scaleT = maxT * 1.12 || 1;
            this.scaleP = maxP * 1.12 || 1;
            this.peakT = maxT;
            this.peakP = maxP;
        }

        /** @param {number} rpm live engine RPM */
        update(rpm) {
            if (!this.ctx) return;
            // Ease the needle toward the live value for a smooth readout.
            this.curRPM += (rpm - this.curRPM) * 0.18;
            this._draw();
        }

        _x(rpm) { return (rpm / this.maxRPM) * (this.w - 8) + 4; }
        _yT(t) { return this.h - 4 - (t / this.scaleT) * (this.h - 30); }
        _yP(p) { return this.h - 4 - (p / this.scaleP) * (this.h - 30); }

        _draw() {
            const { ctx, w, h } = this;
            ctx.clearRect(0, 0, w, h);

            // grid
            ctx.strokeStyle = THEME.grid;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 1; i < 4; i++) { const y = (h / 4) * i; ctx.moveTo(0, y); ctx.lineTo(w, y); }
            for (let i = 1; i < 6; i++) { const x = (w / 6) * i; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
            ctx.stroke();

            // redline zone
            const rlX = this._x(this.spec.redlineRPM);
            ctx.fillStyle = 'rgba(255,51,68,0.10)';
            ctx.fillRect(rlX, 0, w - rlX, h);
            ctx.strokeStyle = THEME.redline; ctx.setLineDash([3, 3]);
            ctx.beginPath(); ctx.moveTo(rlX, 0); ctx.lineTo(rlX, h); ctx.stroke();
            ctx.setLineDash([]);

            // torque curve
            ctx.strokeStyle = THEME.torque; ctx.lineWidth = 2; ctx.beginPath();
            this.curve.forEach((p, i) => {
                const x = this._x(p.rpm), y = this._yT(p.t);
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            });
            ctx.stroke();

            // power curve
            ctx.strokeStyle = THEME.power; ctx.lineWidth = 2; ctx.beginPath();
            this.curve.forEach((p, i) => {
                const x = this._x(p.rpm), y = this._yP(p.p);
                i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            });
            ctx.stroke();

            // live RPM marker + values
            const rpm = Math.max(0, Math.min(this.maxRPM, this.curRPM));
            const t = torqueAt(this.spec, rpm), p = powerAt(this.spec, rpm);
            const mx = this._x(rpm);
            ctx.strokeStyle = THEME.green; ctx.globalAlpha = 0.6;
            ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, h); ctx.stroke();
            ctx.globalAlpha = 1;
            // dots on each curve
            ctx.fillStyle = THEME.torque;
            ctx.beginPath(); ctx.arc(mx, this._yT(t), 3, 0, 7); ctx.fill();
            ctx.fillStyle = THEME.power;
            ctx.beginPath(); ctx.arc(mx, this._yP(p), 3, 0, 7); ctx.fill();

            // readout
            ctx.font = THEME.font;
            ctx.fillStyle = THEME.green;
            ctx.fillText(`RPM ${Math.round(rpm)}`, 6, 14);
            ctx.fillStyle = THEME.torque;
            ctx.textAlign = 'right';
            ctx.fillText(`${t.toFixed(t < 100 ? 1 : 0)} ${this.spec.torqueUnit}`, w - 6, 14);
            ctx.fillStyle = THEME.power;
            ctx.fillText(`${p.toFixed(p < 100 ? 1 : 0)} ${this.spec.powerUnit}`, w - 6, h - 6);
            ctx.textAlign = 'left';
        }
    }

    /* ------------------------------------------------------------------
     * themeGUI — restyle a lil-gui instance to the CRT terminal look.
     * Injects a <style> once, then tags the GUI root.
     * ------------------------------------------------------------------ */
    let _guiStyleInjected = false;
    function themeGUI(gui) {
        if (!_guiStyleInjected) {
            const css = `
            .lil-gui {
                --background-color: #020a02;
                --text-color: #33ff00;
                --title-background-color: #04140422;
                --title-text-color: #33ff00;
                --widget-color: #0a1f0a;
                --hover-color: #103510;
                --focus-color: #155515;
                --number-color: #ffaa00;
                --string-color: #00d0ff;
                --font-family: 'Courier New', monospace;
                --font-size: 12px;
                --widget-height: 22px;
                border: 1px solid #1ea300;
                box-shadow: 0 0 14px rgba(51,255,0,0.18);
                text-shadow: 0 0 5px rgba(51,255,0,0.45);
            }
            .lil-gui .title { letter-spacing: 2px; text-transform: uppercase; border-bottom: 1px solid #0d2200; }
            .lil-gui .controller { border-bottom: 1px solid #061206; }
            .lil-gui input[type=checkbox] { accent-color: #33ff00; }
            `;
            const tag = document.createElement('style');
            tag.textContent = css;
            document.head.appendChild(tag);
            _guiStyleInjected = true;
        }
        return gui;
    }

    global.SimCore = { Dyno, themeGUI, torqueAt, powerAt, THEME };
})(window);
