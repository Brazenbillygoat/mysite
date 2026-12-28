/* global module */

(function (root, factory) {
  const wind = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = wind;
  } else {
    root.SandboxWind = wind;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const clamp = (value, minimum, maximum) => Math.min(Math.max(value, minimum), maximum);

  const getGlyphRadius = (glyph) => Math.max(5, Math.min(14, glyph.width * 0.48));

  const resetWindSimulation = (state, baseline = state.baseline) => {
    const phraseWidth = state.glyphs.reduce(
      (total, glyph, index) => total + glyph.width + (index ? state.spacing : 0),
      0
    );
    let cursor = -phraseWidth - Math.max(24, state.width * 0.04);

    state.baseline = clamp(baseline, state.bounds.top, state.bounds.bottom);
    state.glyphs.forEach((glyph, index) => {
      glyph.x = cursor + glyph.width / 2;
      glyph.y = state.baseline + Math.sin(index * 0.72) * 2;
      glyph.vx = state.drift * (0.82 + index / Math.max(40, state.glyphs.length * 5));
      glyph.vy = 0;
      glyph.snagRemaining = 0;
      glyph.lastEncounter = -1;
      cursor += glyph.width + state.spacing;
    });
    state.completed = false;
    state.cycles += 1;
    return state;
  };

  const createWindSimulation = ({
    glyphWidths,
    width,
    height,
    baseline = height * 0.35,
    drift = Math.min(210, Math.max(105, width * 0.14)),
  }) => {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    const state = {
      width: safeWidth,
      height: safeHeight,
      baseline,
      drift,
      spacing: clamp(safeWidth * 0.0018, 0.8, 2.6),
      bounds: {
        top: 56,
        right: safeWidth,
        bottom: Math.max(72, safeHeight - 18),
        left: 0,
      },
      glyphs: glyphWidths.map((glyphWidth, index) => ({
        width: Math.max(2, glyphWidth),
        x: 0,
        y: baseline,
        vx: drift,
        vy: 0,
        phase: index * 0.67,
        snagRemaining: 0,
        lastEncounter: -1,
      })),
      time: 0,
      cycles: -1,
      encounters: 0,
      completed: false,
    };

    return resetWindSimulation(state, baseline);
  };

  const resizeWindSimulation = (state, { width, height, baseline = state.baseline }) => {
    const nextWidth = Math.max(1, width);
    const nextHeight = Math.max(1, height);
    const widthRatio = nextWidth / state.width;
    const heightRatio = nextHeight / state.height;

    state.glyphs.forEach((glyph) => {
      glyph.x *= widthRatio;
      glyph.y *= heightRatio;
      glyph.vx *= widthRatio;
      glyph.vy *= heightRatio;
    });
    state.width = nextWidth;
    state.height = nextHeight;
    state.spacing = clamp(nextWidth * 0.0018, 0.8, 2.6);
    state.bounds.right = nextWidth;
    state.bounds.bottom = Math.max(state.bounds.top + 16, nextHeight - 18);
    state.baseline = clamp(baseline, state.bounds.top, state.bounds.bottom);
    state.glyphs.forEach((glyph) => {
      const radius = getGlyphRadius(glyph);
      glyph.y = clamp(glyph.y, state.bounds.top + radius, state.bounds.bottom - radius);
    });
    return state;
  };

  const nearestPointOnSegment = (point, obstacle) => {
    const segmentX = obstacle.x2 - obstacle.x1;
    const segmentY = obstacle.y2 - obstacle.y1;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;
    const rawProgress = lengthSquared
      ? ((point.x - obstacle.x1) * segmentX + (point.y - obstacle.y1) * segmentY) / lengthSquared
      : 0;
    const progress = clamp(rawProgress, 0, 1);

    return {
      x: obstacle.x1 + segmentX * progress,
      y: obstacle.y1 + segmentY * progress,
      progress,
      rawProgress,
    };
  };

  const noteEncounter = (state, glyph, obstacle, normalX, normalY) => {
    const inwardVelocity = glyph.vx * normalX + glyph.vy * normalY;
    if (inwardVelocity < 0) {
      glyph.vx -= inwardVelocity * normalX * 1.12;
      glyph.vy -= inwardVelocity * normalY * 1.12;
    }

    const curl = obstacle.curl ?? 22;
    const curlDirection = Math.sin(glyph.phase + state.time * 0.8) >= 0 ? 1 : -1;
    glyph.vx += -normalY * curl * curlDirection;
    glyph.vy += normalX * curl * curlDirection;
    glyph.vx *= 1 - clamp(obstacle.snag ?? 0.28, 0, 0.92) * 0.46;
    glyph.snagRemaining = Math.max(glyph.snagRemaining, (obstacle.snag ?? 0.28) * 0.52);

    if (state.time - glyph.lastEncounter > 0.08) {
      state.encounters += 1;
      glyph.lastEncounter = state.time;
    }
  };

  const collideWithCircle = (state, glyph, obstacle) => {
    const radius = getGlyphRadius(glyph) + obstacle.radius;
    const deltaX = glyph.x - obstacle.x;
    const deltaY = glyph.y - obstacle.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance >= radius) return;

    const normalX = distance > 0.001 ? deltaX / distance : 0;
    const normalY = distance > 0.001 ? deltaY / distance : -1;
    const penetration = radius - distance;
    glyph.x += normalX * penetration;
    glyph.y += normalY * penetration;
    noteEncounter(state, glyph, obstacle, normalX, normalY);
  };

  const collideWithSegment = (state, glyph, obstacle) => {
    const nearest = nearestPointOnSegment(glyph, obstacle);
    const segmentX = obstacle.x2 - obstacle.x1;
    const segmentY = obstacle.y2 - obstacle.y1;
    const segmentLength = Math.hypot(segmentX, segmentY) || 1;
    let normalX = segmentY / segmentLength;
    let normalY = -segmentX / segmentLength;
    const radius = getGlyphRadius(glyph) + (obstacle.clearance ?? 2);

    if (obstacle.oneSided === "above") {
      if (nearest.rawProgress < 0 || nearest.rawProgress > 1) {
        const deltaX = glyph.x - nearest.x;
        const deltaY = glyph.y - nearest.y;
        const distance = Math.hypot(deltaX, deltaY);
        if (distance >= radius) return;
        if (distance > 0.001) {
          normalX = deltaX / distance;
          normalY = deltaY / distance;
        }
        const penetration = radius - distance;
        glyph.x += normalX * penetration;
        glyph.y += normalY * penetration;
        noteEncounter(state, glyph, obstacle, normalX, normalY);
        return;
      }

      const signedDistance = (glyph.x - nearest.x) * normalX + (glyph.y - nearest.y) * normalY;
      if (signedDistance >= radius || signedDistance < -radius * 4) return;
      const penetration = radius - signedDistance;
      glyph.x += normalX * penetration;
      glyph.y += normalY * penetration;
      noteEncounter(state, glyph, obstacle, normalX, normalY);
      return;
    }

    const deltaX = glyph.x - nearest.x;
    const deltaY = glyph.y - nearest.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance >= radius) return;
    if (distance > 0.001) {
      normalX = deltaX / distance;
      normalY = deltaY / distance;
    }
    const penetration = radius - distance;
    glyph.x += normalX * penetration;
    glyph.y += normalY * penetration;
    noteEncounter(state, glyph, obstacle, normalX, normalY);
  };

  const applyNeighborSprings = (state, forces) => {
    for (let index = 1; index < state.glyphs.length; index += 1) {
      const previous = state.glyphs[index - 1];
      const current = state.glyphs[index];
      const targetGap = (previous.width + current.width) / 2 + state.spacing;
      const gap = current.x - previous.x;
      const springForce = clamp((gap - targetGap) * 8.5, -240, 240);
      forces[index - 1].x += springForce;
      forces[index].x -= springForce;

      const verticalForce = clamp((current.y - previous.y) * 2.4, -55, 55);
      forces[index - 1].y += verticalForce;
      forces[index].y -= verticalForce;

      const minimumGap = targetGap * 0.2;
      if (gap < minimumGap) {
        const orderForce = (minimumGap - gap) * 34;
        forces[index - 1].x -= orderForce;
        forces[index].x += orderForce;
      }
    }
  };

  const enforceReadingOrder = (state) => {
    for (let index = 1; index < state.glyphs.length; index += 1) {
      const previous = state.glyphs[index - 1];
      const current = state.glyphs[index];
      const targetGap = (previous.width + current.width) / 2 + state.spacing;
      const minimumGap = targetGap * 0.12;
      if (current.x >= previous.x + minimumGap) continue;

      const center = (current.x + previous.x) / 2;
      previous.x = center - minimumGap / 2;
      current.x = center + minimumGap / 2;
      previous.vx = Math.min(previous.vx, current.vx);
      current.vx = Math.max(current.vx, previous.vx);
    }
  };

  const stepWindSimulation = (
    state,
    {
      elapsed,
      baseline = state.baseline,
      drift = state.drift,
      obstacles = [],
      bounds = state.bounds,
    }
  ) => {
    const duration = clamp(elapsed, 0, 0.06);
    const substeps = Math.max(1, Math.ceil(duration / 0.015));
    const stepDuration = duration / substeps;

    state.baseline = clamp(baseline, bounds.top, bounds.bottom);
    state.drift = drift;
    state.bounds = { ...state.bounds, ...bounds };

    for (let step = 0; step < substeps; step += 1) {
      state.time += stepDuration;
      const forces = state.glyphs.map((glyph) => {
        const wave = Math.sin(state.time * 2.1 + glyph.phase) * 5.2;
        const targetY = state.baseline + wave;
        const recovery = glyph.snagRemaining > 0 ? 1.5 : 2.8;
        glyph.snagRemaining = Math.max(0, glyph.snagRemaining - stepDuration);
        return {
          x: (state.drift - glyph.vx) * recovery + Math.cos(state.time + glyph.phase) * 3,
          y: (targetY - glyph.y) * 5.6 - glyph.vy * 2.25,
        };
      });

      applyNeighborSprings(state, forces);

      state.glyphs.forEach((glyph, index) => {
        glyph.vx += forces[index].x * stepDuration;
        glyph.vy += forces[index].y * stepDuration;
        glyph.vx = clamp(glyph.vx, 8, Math.max(40, state.drift * 1.75));
        glyph.vy = clamp(glyph.vy, -180, 180);
        glyph.x += glyph.vx * stepDuration;
        glyph.y += glyph.vy * stepDuration;

        obstacles.forEach((obstacle) => {
          if (obstacle.type === "circle") collideWithCircle(state, glyph, obstacle);
          if (obstacle.type === "segment") collideWithSegment(state, glyph, obstacle);
        });

        const radius = getGlyphRadius(glyph);
        if (glyph.y < state.bounds.top + radius) {
          glyph.y = state.bounds.top + radius;
          glyph.vy = Math.abs(glyph.vy) * 0.42;
        }
        if (glyph.y > state.bounds.bottom - radius) {
          glyph.y = state.bounds.bottom - radius;
          glyph.vy = -Math.abs(glyph.vy) * 0.42;
        }
      });

      enforceReadingOrder(state);
    }

    state.completed = Boolean(
      state.glyphs.length &&
      state.glyphs[0].x > state.bounds.right + Math.max(60, state.width * 0.08)
    );
    return state;
  };

  return {
    createWindSimulation,
    resetWindSimulation,
    resizeWindSimulation,
    stepWindSimulation,
  };
});
