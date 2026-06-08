import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

export function RiskExposureChart({ data }: { data: { market: string; value: number; color: string }[] }) {
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // Clear existing SVGs to prevent duplicates when data updates
    d3.select(chartRef.current).select("svg").remove();

    const width = 200;
    const height = 200;
    const margin = 10;
    const radius = Math.min(width, height) / 2 - margin;

    const svg = d3.select(chartRef.current)
      .append("svg")
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${width / 2},${height / 2})`);

    const color = d3.scaleOrdinal<string>()
      .domain(data.map(d => d.market))
      .range(data.map(d => d.color));

    const pie = d3.pie<{ market: string; value: number; color: string }>()
      .value(d => d.value)
      .sort(null);

    const arc = d3.arc<d3.PieArcDatum<{ market: string; value: number; color: string }>>()
      .innerRadius(radius * 0.6)
      .outerRadius(radius);

    const arcs = svg.selectAll("path")
      .data(pie(data))
      .enter()
      .append("path")
      .attr("d", arc)
      .attr("fill", d => color(d.data.market))
      .attr("stroke", "#0f172a") // Match container background (slate-900)
      .style("stroke-width", "2px")
      .style("opacity", 0.9);
      
    // Add interactivity
    arcs.on("mouseover", function() { d3.select(this).style("opacity", 1).style("cursor", "pointer"); })
        .on("mouseout", function() { d3.select(this).style("opacity", 0.9); });

    // Central text
    svg.append("text")
       .attr("text-anchor", "middle")
       .attr("dy", "0.3em")
       .style("fill", "#94a3b8")
       .style("font-size", "14px")
       .style("font-weight", "500")
       .text("Total Risk");

  }, [data]);

  return <div ref={chartRef} className="flex justify-center items-center" />;
}
