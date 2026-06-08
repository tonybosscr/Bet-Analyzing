import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

interface VolatilityGaugeProps {
  value: number; // 0 to 100
}

export function VolatilityGauge({ value }: VolatilityGaugeProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    // Constrain value
    const constrainedValue = Math.min(100, Math.max(0, value));

    // Clear previous elements
    d3.select(svgRef.current).selectAll('*').remove();

    const width = 240;
    const height = 180;
    const margin = { top: 20, right: 20, bottom: 30, left: 20 };

    const svg = d3
      .select(svgRef.current)
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', '100%');

    // Create a group centered at bottom center of the gauge area
    const centerGroup = svg
      .append('g')
      .attr('transform', `translate(${width / 2}, ${height - margin.bottom})`);

    // Arc dimensions
    const outerRadius = 85;
    const innerRadius = 65;

    // Angle configuration (Start from -110 degrees to +110 degrees)
    const degToRad = (deg: number) => (deg * Math.PI) / 180;
    const startAngle = degToRad(-110);
    const endAngle = degToRad(110);

    // Scaling value from 0-100 to startAngle - endAngle range
    const angleScale = d3
      .scaleLinear()
      .domain([0, 100])
      .range([startAngle, endAngle]);

    const targetAngle = angleScale(constrainedValue);

    // Dynamic Arc Generator
    const arcGenerator = d3
      .arc()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .cornerRadius(4)
      .startAngle(startAngle);

    // Gradient setup for the gauge arc
    const defs = svg.append('defs');
    const gradient = defs
      .append('linearGradient')
      .attr('id', 'gauge-gradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '0%');

    gradient.append('stop').attr('offset', '0%').attr('stop-color', '#10b981'); // Emerald (Stable)
    gradient.append('stop').attr('offset', '60%').attr('stop-color', '#f59e0b'); // Amber (Elevated)
    gradient.append('stop').attr('offset', '100%').attr('stop-color', '#ef4444'); // Red (Volatile)

    // Append background arc
    centerGroup
      .append('path')
      .datum({ endAngle: endAngle })
      .attr('d', arcGenerator as any)
      .attr('fill', '#1e293b') // slate-800
      .attr('stroke', '#334155') // slate-700
      .attr('stroke-width', 0.5)
      .attr('opacity', 0.5);

    // Append filled foreground arc with transition
    const foreground = centerGroup
      .append('path')
      .datum({ endAngle: startAngle })
      .attr('d', arcGenerator as any)
      .attr('fill', 'url(#gauge-gradient)');

    foreground
      .transition()
      .duration(1000)
      .ease(d3.easeElasticOut.amplitude(1.1).period(0.6))
      .attrTween('d', function (d: any) {
        const interpolate = d3.interpolate(d.endAngle, targetAngle);
        return function (t) {
          d.endAngle = interpolate(t);
          return arcGenerator(d) as string;
        };
      });

    // Add ticks
    const tickValues = [0, 25, 50, 75, 100];
    const ticks = centerGroup
      .selectAll('.tick')
      .data(tickValues)
      .enter()
      .append('g')
      .attr('class', 'tick');

    ticks.each(function (d) {
      const angle = angleScale(d);
      const isExtreme = d === 0 || d === 100;
      
      // Lines
      d3.select(this)
        .append('line')
        .attr('x1', (innerRadius - 4) * Math.sin(angle))
        .attr('y1', -(innerRadius - 4) * Math.cos(angle))
        .attr('x2', (innerRadius - 10) * Math.sin(angle))
        .attr('y2', -(innerRadius - 10) * Math.cos(angle))
        .attr('stroke', isExtreme ? '#cbd5e1' : '#64748b')
        .attr('stroke-width', isExtreme ? 1.5 : 1);

      // Text
      d3.select(this)
        .append('text')
        .attr('x', (innerRadius - 16) * Math.sin(angle))
        .attr('y', -(innerRadius - 16) * Math.cos(angle))
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .attr('fill', '#94a3b8')
        .attr('font-size', '8px')
        .attr('font-family', 'var(--font-mono, monospace)')
        .attr('font-weight', 'medium')
        .text(d);
    });

    // Outer boundary highlights
    centerGroup
      .append('circle')
      .attr('cx', 0)
      .attr('cy', 0)
      .attr('r', 8)
      .attr('fill', '#0f172a') // slate-900
      .attr('stroke', '#cbd5e1')
      .attr('stroke-width', 2);

    // Needle group for rotation animation
    const needleGroup = centerGroup.append('g').attr('class', 'needle');

    const needleLine = d3.line();
    const needlePoints: [number, number][] = [
      [0, -5],
      [outerRadius - 12, 0],
      [0, 5],
      [-10, 0],
      [0, -5],
    ];

    // Build standard pointed needle extending upward
    const needlePath = needleGroup
      .append('path')
      .attr('d', needleLine(needlePoints))
      .attr('fill', '#f1f5f9')
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 1.5);

    // Initial needle angle points straight down/left (the startAngle)
    // Convert angle to degrees relative to 12 o'clock (0 rad = 12 o'clock, clockwise)
    const angleToDegrees = (angleRad: number) => (angleRad * 180) / Math.PI - 90;

    const initialRotation = angleToDegrees(startAngle);
    const targetRotation = angleToDegrees(targetAngle);

    needleGroup.attr('transform', `rotate(${initialRotation})`);

    needleGroup
      .transition()
      .duration(1200)
      .ease(d3.easeCubicOut)
      .attr('transform', `rotate(${targetRotation})`);

    // Add rating indicator text
    let rating = 'STABLE';
    let ratingColor = '#10b981';
    if (constrainedValue > 75) {
      rating = 'CRITICAL VOLATILE';
      ratingColor = '#ef4444';
    } else if (constrainedValue > 45) {
      rating = 'ELEVATEDTEMPO';
      ratingColor = '#f59e0b';
    }

    centerGroup
      .append('text')
      .attr('x', 0)
      .attr('y', -30)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .attr('font-size', '16px')
      .attr('font-weight', '900')
      .attr('font-family', 'var(--font-mono, monospace)')
      .text(`${constrainedValue.toFixed(1)}%`);

    centerGroup
      .append('text')
      .attr('x', 0)
      .attr('y', -14)
      .attr('text-anchor', 'middle')
      .attr('fill', ratingColor)
      .attr('font-size', '8px')
      .attr('font-weight', 'bold')
      .attr('font-family', 'var(--font-mono, monospace)')
      .attr('letter-spacing', '0.15em')
      .text(rating);

  }, [value]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center">
      <div className="w-[240px] h-[160px] relative">
        <svg ref={svgRef} className="overflow-visible" id="d3-radial-gauge-svg" />
      </div>
    </div>
  );
}
