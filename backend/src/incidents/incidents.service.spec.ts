
// Purpose: Unit tests for the incident status workflow (assertStatusTransition).
// Connects to: incidents.service.ts. Run with `npm test` in backend/.

import { BadRequestException } from '@nestjs/common';
import { assertStatusTransition } from './incidents.service';
import { IncidentStatus } from './entities/incident.entity';
import { describe, it, expect } from '@jest/globals';

describe('incident status workflow', () => {
  it('allows open -> investigating -> resolved -> closed', () => {
    expect(() =>
      assertStatusTransition(
        IncidentStatus.OPEN,
        IncidentStatus.INVESTIGATING,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        IncidentStatus.INVESTIGATING,
        IncidentStatus.RESOLVED,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        IncidentStatus.RESOLVED,
        IncidentStatus.CLOSED,
      ),
    ).not.toThrow();
  });

  it('allows reopening from resolved or closed', () => {
    expect(() =>
      assertStatusTransition(
        IncidentStatus.RESOLVED,
        IncidentStatus.REOPENED,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        IncidentStatus.CLOSED,
        IncidentStatus.REOPENED,
      ),
    ).not.toThrow();
  });

  it('allows staying in the same status (severity-only update)', () => {
    expect(() =>
      assertStatusTransition(
        IncidentStatus.OPEN,
        IncidentStatus.OPEN,
      ),
    ).not.toThrow();
  });

  it('rejects invalid transitions with a 400 error', () => {
    expect(() =>
      assertStatusTransition(
        IncidentStatus.CLOSED,
        IncidentStatus.INVESTIGATING,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      assertStatusTransition(
        IncidentStatus.OPEN,
        IncidentStatus.REOPENED,
      ),
    ).toThrow(BadRequestException);
  });
});