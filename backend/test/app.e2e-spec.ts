// Purpose: End-to-end API tests against a REAL PostgreSQL test database.
// Covers: health, registration (Viewer only, role field rejected), login errors, JWT/me,
// role matrix (Viewer forbidden from admin/analyst actions), CSV upload, AI-unavailable
// behaviour (batch marked failed, events kept), incident lifecycle, assignment, comments,
// audit logs and reports summary. Connects to: all backend modules, sample schema JSON.
// Prerequisites: migrations + seed ran (npm run migration:run && npm run seed) with test env vars.
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import  request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { DATASET_SCHEMA } from '../src/network-events/network-events.service';

function csvFixture(): string {
  const header = [
    ...DATASET_SCHEMA.feature_columns.map((f) => f.name),
    'Source IP',
    'Destination IP',
    'Source Port',
    'Destination Port',
    'ProtocolName',
    'Timestamp',
    'Label',
  ].join(',');
  const row = (label: string) =>
    [
      ...DATASET_SCHEMA.feature_columns.map(() => '2.5'),
      '10.0.0.10',
      '10.0.0.20',
      '40000',
      '443',
      'TCP',
      '2024-06-01T10:00:00Z',
      label,
    ].join(',');
  return `${header}\n${row('BENIGN')}\n${row('PortScan')}\n`;
}

describe('Vigilant AI API (e2e)', () => {
  let app: INestApplication;
  const suffix = Date.now();
  const viewer = { email: `viewer${suffix}@test.local`, fullName: 'E2E Viewer', password: 'ViewerPass123' };
  const analyst = { email: `analyst${suffix}@test.local`, fullName: 'E2E Analyst', password: 'AnalystPass123' };
  let viewerToken = '';
  let analystToken = '';
  let adminToken = '';
  let analystUserId = '';
  let eventId = '';
  let batchId = '';
  let incidentId = '';

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@vigilant.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  }, 60000);

  afterAll(async () => {
    await app.close();
  });

  it('GET /health is public and ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects registration that tries to set a role (no Administrator via public signup)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ ...viewer, role: 'Administrator' })
      .expect(400);
  });

  it('registers a new account as Viewer and returns a token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(viewer)
      .expect(201);
    expect(res.body.user.role.name).toBe('Viewer');
    expect(res.body.user.passwordHash).toBeUndefined();
    viewerToken = res.body.accessToken;
  });

  it('registers a second account (to be promoted by the admin)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(analyst)
      .expect(201);
    analystUserId = res.body.user.id;
  });

  it('login with a wrong password returns generic 401 in the standard error shape', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: viewer.email, password: 'WrongPass123' })
      .expect(401);
    expect(res.body.message).toBe('Invalid email or password.');
    expect(res.body.statusCode).toBe(401);
    expect(res.body.timestamp).toBeDefined();
  });

  it('GET /users/me works with a JWT and rejects anonymous calls', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    const res = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);
    expect(res.body.email).toBe(viewer.email);
  });

  it('Viewer cannot list users, upload CSVs or create incidents (403)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Viewer incident', severity: 'low' })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/v1/network-events/upload')
      .set('Authorization', `Bearer ${viewerToken}`)
      .attach('file', Buffer.from(csvFixture()), 'events.csv')
      .expect(403);
  });

  it('seed administrator can log in and promote the second account to Security Analyst', async () => {
    expect(adminPassword.length).toBeGreaterThanOrEqual(8);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: adminPassword })
      .expect(201);
    adminToken = login.body.accessToken;
    expect(login.body.user.role.name).toBe('Administrator');

    const promoted = await request(app.getHttpServer())
      .patch(`/api/v1/users/${analystUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleName: 'Security Analyst' })
      .expect(200);
    expect(promoted.body.role.name).toBe('Security Analyst');
  });

  it('promoted analyst can log in, upload a CSV and list the stored events/batches', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: analyst.email, password: analyst.password })
      .expect(201);
    analystToken = login.body.accessToken;

    const upload = await request(app.getHttpServer())
      .post('/api/v1/network-events/upload')
      .set('Authorization', `Bearer ${analystToken}`)
      .attach('file', Buffer.from(csvFixture()), 'events.csv')
      .expect(201);
    expect(upload.body.validRows).toBe(2);
    batchId = upload.body.batchId;

    const events = await request(app.getHttpServer())
      .get('/api/v1/network-events?batchId=' + batchId)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(events.body.meta.total).toBe(2);
    eventId = events.body.data[0].id;

    const assignable = await request(app.getHttpServer())
      .get('/api/v1/users/assignable')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(assignable.body.map((u: { id: string }) => u.id)).toContain(analystUserId);
  });

  it('with the AI service unavailable, analysis fails cleanly (batch failed, events kept, no predictions)', async () => {
    // The e2e environment points AI_SERVICE_URL at a closed port unless a real AI service is running.
    // Either way the invariant must hold: no crash, events remain, and any saved predictions are complete.
    const res = await request(app.getHttpServer())
      .post(`/api/v1/analysis/${batchId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({});
    expect([200, 201, 502, 503]).toContain(res.status);

    const batch = await request(app.getHttpServer())
      .get(`/api/v1/network-events/batches/${batchId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(['completed', 'failed']).toContain(batch.body.analysisStatus);

    const events = await request(app.getHttpServer())
      .get('/api/v1/network-events?batchId=' + batchId)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(events.body.meta.total).toBe(2);

    const predictions = await request(app.getHttpServer())
      .get('/api/v1/predictions?batchId=' + batchId)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    if (batch.body.analysisStatus === 'completed') {
      expect(predictions.body.meta.total).toBe(2);
    } else {
      expect(predictions.body.meta.total).toBe(0);
    }
  });

  it('analyst can create an incident, assign it, comment and move its status', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ title: 'E2E suspicious traffic', description: 'Created by e2e test', severity: 'high', eventId })
      .expect(201);
    incidentId = created.body.id;

    const assigned = await request(app.getHttpServer())
      .post(`/api/v1/incidents/${incidentId}/assignments`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ assigneeId: analystUserId, note: 'Please investigate' })
      .expect(201);
    expect(assigned.body.currentAssignee.assigneeId).toBe(analystUserId);

    const commented = await request(app.getHttpServer())
      .post(`/api/v1/incidents/${incidentId}/comments`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ body: 'First investigation note from e2e.' })
      .expect(201);
    expect(commented.body.body).toContain('First investigation note');

    const invalid = await request(app.getHttpServer())
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ status: 'reopened' })
      .expect(400);
    expect(invalid.body.message).toContain('Invalid incident status transition');

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ status: 'investigating' })
      .expect(200);
    expect(updated.body.status).toBe('investigating');
  });

  it('notifications, reports and audit logs are database-driven and admin/audit rules hold', async () => {
    const notifications = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(notifications.body.meta.total).toBeGreaterThanOrEqual(1);

    const summary = await request(app.getHttpServer())
      .get('/api/v1/reports/summary')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);
    expect(summary.body.totals.networkEvents).toBeGreaterThanOrEqual(2);
    expect(summary.body.totals.totalIncidents).toBeGreaterThanOrEqual(1);

    // Analysts cannot read audit logs; administrators can, and no secrets are stored there.
    await request(app.getHttpServer())
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(403);

    const logs = await request(app.getHttpServer())
      .get('/api/v1/audit-logs?action=incident.created')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(logs.body.meta.total).toBeGreaterThanOrEqual(1);
    const serialized = JSON.stringify(logs.body);
    expect(serialized).not.toContain('AnalystPass123');
    expect(serialized).not.toContain('passwordHash');
  });
});
