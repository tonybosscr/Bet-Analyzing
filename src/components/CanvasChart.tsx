import React, { useEffect, useRef } from 'react';

class CanvasChartsController {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  history: { min: number, value: number }[];
  padding: number;
  maxOddsVal: number;

  constructor(canvasElement: HTMLCanvasElement) {
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.history = [];
    this.padding = 40;
    this.maxOddsVal = 5.0; // Adjusted for odds plotting
  }

  appendOddsPoint(minute: number, currentOdds: number) {
    this.history.push({ min: minute, value: currentOdds });
    this.history.sort((a, b) => a.min - b.min);
    this.render();
  }

  setMaxOdds(val: number) {
     this.maxOddsVal = val;
     this.render();
  }

  render() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    // Clear background
    this.ctx.fillStyle = '#0f172a'; // tailwind slate-900
    this.ctx.fillRect(0, 0, w, h);
    
    this.drawChartAxes(w, h);
    
    if (this.history.length === 0) return;

    this.ctx.strokeStyle = '#3b82f6'; // tailwind blue-500
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();

    // Base Y is 1.0 (minimum odds)
    const getY = (val: number) => h - this.padding - ((val - 1.0) / (this.maxOddsVal - 1.0)) * (h - 2 * this.padding);
    const getX = (min: number) => this.padding + (min / 90) * (w - 2 * this.padding);

    this.history.forEach((pt, idx) => {
      const x = getX(pt.min);
      const y = getY(pt.value);
      
      if (idx === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    });
    this.ctx.stroke();

    // Render data points as circles
    this.history.forEach((pt) => {
      const x = getX(pt.min);
      const y = getY(pt.value);
      
      this.ctx.fillStyle = '#10b981'; // tailwind emerald-500
      this.ctx.beginPath();
      this.ctx.arc(x, y, 5, 0, 2 * Math.PI);
      this.ctx.fill();
    });
  }

  drawChartAxes(w: number, h: number) {
    this.ctx.strokeStyle = '#334155'; // tailwind slate-700
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    
    // Y-Axis
    this.ctx.moveTo(this.padding, this.padding);
    this.ctx.lineTo(this.padding, h - this.padding);
    
    // X-Axis
    this.ctx.lineTo(w - this.padding, h - this.padding);
    this.ctx.stroke();

    // Draw Gridlines and Labels
    this.ctx.fillStyle = '#64748b'; // tailwind slate-500
    this.ctx.font = '11px ui-sans-serif, system-ui';
    this.ctx.textAlign = 'center';

    // X-Axis labels (minutes)
    for (let i = 0; i <= 6; i++) {
      const min = i * 15;
      const x = this.padding + (min / 90) * (w - 2 * this.padding);
      this.ctx.fillText(`${min}'`, x, h - this.padding + 20);
      
      // Vertical faint gridlines
      this.ctx.beginPath();
      this.ctx.strokeStyle = '#1e293b';
      this.ctx.moveTo(x, this.padding);
      this.ctx.lineTo(x, h - this.padding);
      this.ctx.stroke();
    }

    // Y-Axis labels (odds)
    this.ctx.textAlign = 'right';
    this.ctx.textBaseline = 'middle';
    for(let i=0; i<=4; i++) {
        const val = 1.0 + i * ((this.maxOddsVal - 1.0) / 4);
        const y = h - this.padding - ((val - 1.0) / (this.maxOddsVal - 1.0)) * (h - 2 * this.padding);
        this.ctx.fillText(val.toFixed(2), this.padding - 10, y);
    }
  }
}

export function CanvasChart({ dataPoints, maxOdds = 5.0 }: { dataPoints: {min: number, value: number}[], maxOdds?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    
    // Set actual responsive sizing
    const rect = canvas.parentElement!.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = 300; // Fixed height

    const controller = new CanvasChartsController(canvas);
    controller.setMaxOdds(maxOdds);
    
    dataPoints.forEach(pt => controller.appendOddsPoint(pt.min, pt.value));
    controller.render();

  }, [dataPoints, maxOdds]);

  return (
    <div className="w-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-2">
      <canvas ref={canvasRef} className="block w-full h-[300px]" />
    </div>
  );
}
