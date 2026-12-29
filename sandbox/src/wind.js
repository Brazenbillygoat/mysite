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

  const getGlyphRadius = (glyph) =>
    glyph.height > 0
      ? Math.max(5, Math.hypot(glyph.width, glyph.height) / 2)
      : Math.max(5, Math.min(14, glyph.width * 0.48));

  const resetWindSimulation = (state, baseline = state.baseline) => {
    const phraseWidth = state.glyphs.reduce(
      (total, glyph, index) => total + glyph.width + (index ? state.spacing : 0),
      0
    );
    let cursor = -phraseWidth - Math.max(24, state.width * 0.04);

    state.baseline = clamp(baseline, state.bounds.top, state.bounds.bottom);
    state.glyphs.forEach((glyph, index) => {
      glyph.x = cursor + glyph.width / 2;
      const radius = getGlyphRadius(glyph);
      glyph.y = clamp(
        state.baseline + Math.sin(index * 0.72) * 2,
        state.bounds.top + radius,
        state.bounds.bottom - radius
      );
      glyph.vx = state.drift * (0.82 + index / Math.max(40, state.glyphs.length * 5));
      glyph.vy = 0;
      glyph.snagRemaining = 0;
      glyph.contactDuration = 0;
      glyph.escapeRemaining = 0;
      glyph.lastEncounter = -1;
      cursor += glyph.width + state.spacing;
    });
    state.completed = false;
    state.progressCheckpointX = state.glyphs[0]?.x ?? 0;
    state.progressCheckpointTime = state.time;
    state.stalledFor = 0;
    state.circleRoutes = [];
    state.cycles += 1;
    return state;
  };

  const createWindSimulation = ({
    glyphWidths,
    glyphHeights,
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
        height: Math.max(0, glyphHeights?.[index] ?? 0),
        x: 0,
        y: baseline,
        vx: drift,
        vy: 0,
        phase: index * 0.67,
        snagRemaining: 0,
        contactDuration: 0,
        escapeRemaining: 0,
        lastEncounter: -1,
      })),
      time: 0,
      cycles: -1,
      encounters: 0,
      recoveryEvents: 0,
      circleRoutes: [],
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

  const resizeWindGlyphs = (state, glyphWidths, glyphHeights) => {
    if (!Array.isArray(glyphWidths) || glyphWidths.length !== state.glyphs.length) return state;
    if (glyphHeights && glyphHeights.length !== state.glyphs.length) return state;

    const firstGlyph = state.glyphs[0];
    const lastGlyph = state.glyphs[state.glyphs.length - 1];
    const center = firstGlyph
      ? (firstGlyph.x - firstGlyph.width / 2 + lastGlyph.x + lastGlyph.width / 2) / 2
      : 0;

    state.glyphs.forEach((glyph, index) => {
      glyph.width = Math.max(2, glyphWidths[index]);
      if (glyphHeights) glyph.height = Math.max(0, glyphHeights[index]);
    });

    const phraseWidth = state.glyphs.reduce(
      (total, glyph, index) => total + glyph.width + (index ? state.spacing : 0),
      0
    );
    let cursor = center - phraseWidth / 2;
    state.glyphs.forEach((glyph) => {
      glyph.x = cursor + glyph.width / 2;
      const radius = getGlyphRadius(glyph);
      glyph.y = clamp(glyph.y, state.bounds.top + radius, state.bounds.bottom - radius);
      cursor += glyph.width + state.spacing;
    });
    state.progressCheckpointX = state.glyphs[0]?.x ?? 0;
    state.progressCheckpointTime = state.time;
    state.stalledFor = 0;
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

  const applyCollisionCorrection = (state, glyph, normalX, normalY, penetration) => {
    const correction = Math.min(penetration, Math.max(2.5, state.drift * 0.028));
    glyph.x += normalX * correction;
    glyph.y += normalY * correction;
  };

  const collideWithCircle = (state, glyph, obstacle, respond = true) => {
    const radius = getGlyphRadius(glyph) + obstacle.radius;
    const deltaX = glyph.x - obstacle.x;
    const deltaY = glyph.y - obstacle.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance >= radius) return false;

    const normalX = distance > 0.001 ? deltaX / distance : 0;
    const normalY = distance > 0.001 ? deltaY / distance : -1;
    const penetration = radius - distance;
    applyCollisionCorrection(state, glyph, normalX, normalY, penetration);
    if (respond) noteEncounter(state, glyph, obstacle, normalX, normalY);
    return true;
  };

  const collideWithSegment = (state, glyph, obstacle, respond = true) => {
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
        if (distance >= radius) return false;
        if (distance > 0.001) {
          normalX = deltaX / distance;
          normalY = deltaY / distance;
        }
        const penetration = radius - distance;
        applyCollisionCorrection(state, glyph, normalX, normalY, penetration);
        if (respond) noteEncounter(state, glyph, obstacle, normalX, normalY);
        return true;
      }

      const signedDistance = (glyph.x - nearest.x) * normalX + (glyph.y - nearest.y) * normalY;
      if (signedDistance >= radius || signedDistance < -radius * 4) return false;
      const penetration = radius - signedDistance;
      applyCollisionCorrection(state, glyph, normalX, normalY, penetration);
      if (respond) noteEncounter(state, glyph, obstacle, normalX, normalY);
      return true;
    }

    const deltaX = glyph.x - nearest.x;
    const deltaY = glyph.y - nearest.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance >= radius) return false;
    if (distance > 0.001) {
      normalX = deltaX / distance;
      normalY = deltaY / distance;
    }
    const penetration = radius - distance;
    applyCollisionCorrection(state, glyph, normalX, normalY, penetration);
    if (respond) noteEncounter(state, glyph, obstacle, normalX, normalY);
    return true;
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

      const minimumGap = targetGap * 0.64;
      if (gap < minimumGap) {
        const orderForce = (minimumGap - gap) * 34;
        forces[index - 1].x -= orderForce;
        forces[index].x += orderForce;
      }
    }
  };

  const constrainPhraseSpacing = (state, previousXs, stepDuration) => {
    const minimumStep = state.drift * stepDuration * 0.018;
    const maximumStep = Math.max(1, state.drift * stepDuration * 1.85);

    state.glyphs.forEach((glyph, index) => {
      glyph.x = clamp(glyph.x, previousXs[index] + minimumStep, previousXs[index] + maximumStep);
    });

    for (let index = 1; index < state.glyphs.length; index += 1) {
      const previous = state.glyphs[index - 1];
      const current = state.glyphs[index];
      const targetGap = (previous.width + current.width) / 2 + state.spacing;
      const minimumGap = targetGap * 0.72;
      const maximumGap = Math.max(targetGap * 1.45, targetGap + 5);
      const constrainedX = clamp(current.x, previous.x + minimumGap, previous.x + maximumGap);

      if (constrainedX !== current.x) {
        current.x = constrainedX;
        current.vx = clamp(current.vx, previous.vx * 0.72, previous.vx + state.drift * 0.18);
      }
    }
  };

  const circleSteeringSideFits = (state, obstacle, radius, side) => {
    const glyphRadius = radius - obstacle.radius;
    const topBound = state.bounds.top + glyphRadius;
    const bottomBound = state.bounds.bottom - glyphRadius;
    const topContour = obstacle.y - radius;
    const bottomContour = obstacle.y + radius;

    return side < 0 ? topContour >= topBound : bottomContour <= bottomBound;
  };

  const chooseCircleSteeringSide = (state, obstacle, radius) => {
    const glyphRadius = radius - obstacle.radius;
    const topBound = state.bounds.top + glyphRadius;
    const bottomBound = state.bounds.bottom - glyphRadius;
    const topContour = obstacle.y - radius;
    const bottomContour = obstacle.y + radius;
    const topFits = circleSteeringSideFits(state, obstacle, radius, -1);
    const bottomFits = circleSteeringSideFits(state, obstacle, radius, 1);

    if (topFits && !bottomFits) return -1;
    if (bottomFits && !topFits) return 1;
    if (topFits && bottomFits) {
      return Math.abs(state.baseline - topContour) <= Math.abs(state.baseline - bottomContour)
        ? -1
        : 1;
    }

    return obstacle.y - topBound >= bottomBound - obstacle.y ? -1 : 1;
  };

  const steerAroundCircles = (state, obstacles, stepDuration) => {
    const maximumGlyphRadius = state.glyphs.reduce(
      (maximum, glyph) => Math.max(maximum, getGlyphRadius(glyph)),
      0
    );
    let circleIndex = 0;

    obstacles.forEach((obstacle) => {
      if (obstacle.type !== "circle") return;
      const steeringRadius = obstacle.radius + maximumGlyphRadius;
      const steeringReach = steeringRadius / Math.sqrt(0.6);
      const routeIndex = circleIndex;
      circleIndex += 1;
      const phraseLeft = state.glyphs[0]?.x ?? Infinity;
      const phraseRight = state.glyphs.at(-1)?.x ?? -Infinity;
      let route = state.circleRoutes[routeIndex];

      if (route && phraseLeft > obstacle.x + steeringReach) {
        state.circleRoutes[routeIndex] = null;
        route = null;
      }
      if (route && phraseRight >= obstacle.x - obstacle.radius) route.committed = true;
      if (
        route &&
        !route.committed &&
        !circleSteeringSideFits(state, obstacle, steeringRadius, route.side)
      ) {
        route = {
          side: chooseCircleSteeringSide(state, obstacle, steeringRadius),
          committed: false,
        };
        state.circleRoutes[routeIndex] = route;
      }
      if (!route) {
        const isApproaching =
          phraseRight >= obstacle.x - steeringReach && phraseLeft <= obstacle.x + steeringReach;
        if (!isApproaching || Math.abs(state.baseline - obstacle.y) >= steeringRadius) return;
        route = {
          side: chooseCircleSteeringSide(state, obstacle, steeringRadius),
          committed: false,
        };
        state.circleRoutes[routeIndex] = route;
      }
      const side = route.side;

      state.glyphs.forEach((glyph) => {
        const glyphRadius = getGlyphRadius(glyph);
        const radius = obstacle.radius + glyphRadius;
        const deltaX = glyph.x - obstacle.x;
        const contourHeight = radius - (0.6 * deltaX * deltaX) / radius;
        if (contourHeight <= 0) return;

        const contourY = clamp(
          obstacle.y + side * contourHeight,
          state.bounds.top + glyphRadius,
          state.bounds.bottom - glyphRadius
        );
        const distanceToContour = contourY - glyph.y;
        if (distanceToContour * side <= 0) return;

        const nudge = Math.min(Math.abs(distanceToContour), state.drift * stepDuration * 1.55);
        glyph.y += side * nudge;
        if (glyph.vy * side < 0) glyph.vy *= 0.55;
      });
    });
    state.circleRoutes.length = circleIndex;
  };

  const updateStallRecovery = (state) => {
    const checkpointDuration = state.time - state.progressCheckpointTime;
    if (checkpointDuration < 0.65 || !state.glyphs.length) return;

    const firstX = state.glyphs[0].x;
    const minimumProgress = state.drift * checkpointDuration * 0.14;
    if (firstX - state.progressCheckpointX < minimumProgress) {
      state.stalledFor += checkpointDuration;
    } else {
      state.stalledFor = Math.max(0, state.stalledFor - checkpointDuration * 0.5);
    }
    state.progressCheckpointX = firstX;
    state.progressCheckpointTime = state.time;

    if (state.stalledFor < 1.3) return;
    const candidates = state.glyphs
      .filter(
        (glyph) =>
          glyph.contactDuration > 0.08 || glyph.snagRemaining > 0 || glyph.vx < state.drift * 0.42
      )
      .sort((first, second) => second.contactDuration - first.contactDuration);
    const recoveryPool = candidates.length
      ? candidates
      : [...state.glyphs].sort((first, second) => first.vx - second.vx);
    const recovering = recoveryPool.slice(0, Math.max(1, Math.ceil(state.glyphs.length * 0.18)));
    recovering.forEach((glyph) => {
      glyph.contactDuration = 0;
      glyph.snagRemaining = 0;
      glyph.escapeRemaining = Math.max(glyph.escapeRemaining, 1.35);
      glyph.vx = Math.max(glyph.vx, state.drift * 0.78);
    });
    state.stalledFor = 0;
    state.recoveryEvents += 1;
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
      const previousXs = state.glyphs.map((glyph) => glyph.x);
      const forces = state.glyphs.map((glyph) => {
        const wave = Math.sin(state.time * 2.1 + glyph.phase) * 5.2;
        const targetY = state.baseline + wave;
        const recovery = glyph.escapeRemaining > 0 ? 5.2 : glyph.snagRemaining > 0 ? 1.5 : 2.8;
        glyph.snagRemaining = Math.max(0, glyph.snagRemaining - stepDuration);
        return {
          x: (state.drift - glyph.vx) * recovery + Math.cos(state.time + glyph.phase) * 3,
          y: (targetY - glyph.y) * 5.6 - glyph.vy * 2.25,
        };
      });

      applyNeighborSprings(state, forces);

      state.glyphs.forEach((glyph, index) => {
        const escaping = glyph.escapeRemaining > 0;
        glyph.escapeRemaining = Math.max(0, glyph.escapeRemaining - stepDuration);
        glyph.vx += forces[index].x * stepDuration;
        glyph.vy += forces[index].y * stepDuration;
        glyph.vx = clamp(
          glyph.vx,
          escaping ? state.drift * 0.62 : 8,
          Math.max(40, state.drift * 1.75)
        );
        glyph.vy = clamp(glyph.vy, -180, 180);
        glyph.x += glyph.vx * stepDuration;
        glyph.y += glyph.vy * stepDuration;

        let collided = false;
        if (!escaping) {
          obstacles.forEach((obstacle) => {
            if (obstacle.type === "circle") {
              collided = collideWithCircle(state, glyph, obstacle) || collided;
            }
            if (obstacle.type === "segment") {
              collided = collideWithSegment(state, glyph, obstacle) || collided;
            }
          });
        }

        glyph.contactDuration = collided
          ? glyph.contactDuration + stepDuration
          : Math.max(0, glyph.contactDuration - stepDuration * 0.65);
        if (glyph.contactDuration >= 0.34) {
          glyph.contactDuration = 0;
          glyph.snagRemaining = 0;
          if (glyph.escapeRemaining <= 0) state.recoveryEvents += 1;
          glyph.escapeRemaining = Math.max(glyph.escapeRemaining, 1.05);
          glyph.vx = Math.max(glyph.vx, state.drift * 0.72);
        }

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

      constrainPhraseSpacing(state, previousXs, stepDuration);
      steerAroundCircles(state, obstacles, stepDuration);
      state.glyphs.forEach((glyph) => {
        if (glyph.escapeRemaining > 0) return;
        obstacles.forEach((obstacle) => {
          if (obstacle.type === "circle") collideWithCircle(state, glyph, obstacle, false);
          if (obstacle.type === "segment") collideWithSegment(state, glyph, obstacle, false);
        });
      });
      updateStallRecovery(state);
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
    resizeWindGlyphs,
    resizeWindSimulation,
    stepWindSimulation,
  };
});
