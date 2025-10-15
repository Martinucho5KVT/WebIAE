import request from 'supertest';
import { app } from '../server.js';

describe('API basic endpoints (DEMO)', function () {
  let token = '';
  let createdId = '';

  it('GET /api/ping -> 200', async function () {
    console.log('🔍 Probando: que /api/ping responda con 200 y "pong"');
    const res = await request(app).get('/api/ping');
    if (res.status !== 200) throw new Error('Expected 200');
    if (!res.body || res.body.message !== 'pong') throw new Error('Invalid ping response');
    console.log('✅ Test /api/ping correcto');
  });

  it('GET /api/health -> 200', async function () {
    console.log('🔍 Probando: que /api/health indique que el servidor está ok');
    const res = await request(app).get('/api/health');
    if (res.status !== 200) throw new Error('Expected 200');
    if (!res.body || typeof res.body.ok === 'undefined') throw new Error('Invalid health');
    console.log('✅ Test /api/health correcto');
  });

  it('POST /api/auth/login (demo creds) -> token', async function () {
    console.log('🔍 Probando: login con credenciales demo y obtención de token JWT');
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@iae.com', password: 'admin123' });
    if (res.status !== 200) throw new Error(`Login failed: ${res.text}`);
    if (!res.body || !res.body.token) throw new Error('Missing token');
    token = res.body.token;
    console.log('✅ Test /api/auth/login correcto');
  });

  it('GET /api/posts -> array', async function () {
    console.log('🔍 Probando: que /api/posts devuelva un array de posts');
    const res = await request(app).get('/api/posts');
    if (res.status !== 200) throw new Error('Expected 200');
    if (!Array.isArray(res.body)) throw new Error('Expected array');
    console.log('✅ Test /api/posts (GET) correcto');
  });

  it('POST /api/posts -> create', async function () {
    console.log('🔍 Probando: creación de un nuevo post');
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'T1', content: 'C1' });
    if (res.status !== 201) throw new Error(`Expected 201, got ${res.status}: ${res.text}`);
    if (!res.body || !res.body._id) throw new Error('Missing created id');
    createdId = String(res.body._id);
    console.log('✅ Test /api/posts (POST create) correcto');
  });

  it('PUT /api/posts/:id -> update', async function () {
    console.log('🔍 Probando: actualización de contenido de un post existente');
    const res = await request(app)
      .put(`/api/posts/${createdId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ content: 'C2' });
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}: ${res.text}`);
    if (!res.body || res.body.content !== 'C2') throw new Error('Did not update content');
    console.log('✅ Test /api/posts/:id (PUT update) correcto');
  });

  it('POST /api/posts/:id/view -> increment', async function () {
    console.log('🔍 Probando: incremento del contador de vistas');
    const res = await request(app).post(`/api/posts/${createdId}/view`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    if (!res.body || typeof res.body.views !== 'number') throw new Error('Invalid views payload');
    console.log('✅ Test /api/posts/:id/view correcto');
  });

  it('POST /api/posts/:id/like -> increment', async function () {
    console.log('🔍 Probando: incremento del contador de likes');
    const res = await request(app).post(`/api/posts/${createdId}/like`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    if (!res.body || typeof res.body.likes !== 'number') throw new Error('Invalid likes payload');
    console.log('✅ Test /api/posts/:id/like correcto');
  });

  it('DELETE /api/posts/:id -> delete', async function () {
    console.log('🔍 Probando: eliminación del post creado durante el test');
    const res = await request(app)
      .delete(`/api/posts/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}: ${res.text}`);
    console.log('✅ Test /api/posts/:id (DELETE) correcto');
  });
});