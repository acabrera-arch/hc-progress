export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { sql } from '@vercel/postgres';


/* =========================================================
   CORS
========================================================= */

const DEFAULT_ALLOWED = [
  'https://harwoodcarpentry.pro',
  'https://www.harwoodcarpentry.pro'
];

const EXTRA_ALLOWED = (
  process.env.ALLOWED_ORIGINS || ''
)
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);

const ALLOWED = [
  ...new Set([
    ...DEFAULT_ALLOWED,
    ...EXTRA_ALLOWED
  ])
];

if (process.env.NODE_ENV !== 'production') {
  [
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ].forEach(origin => {
    if (!ALLOWED.includes(origin)) {
      ALLOWED.push(origin);
    }
  });
}


function buildCorsHeaders(origin) {

  const headers = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, x-admin-key',
    'Access-Control-Max-Age': '86400'
  };

  if (origin && ALLOWED.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;

}


function json(body, status = 200, origin = null) {

  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...buildCorsHeaders(origin)
      }
    }
  );

}


function isAdminRequest(req) {

  const configuredKey =
    process.env.ADMIN_KEY;

  if (!configuredKey) {
    return false;
  }

  return (
    req.headers.get('x-admin-key') ===
    configuredKey
  );

}


export async function OPTIONS(req) {

  const origin =
    req.headers.get('origin');

  return new Response(
    null,
    {
      status: 204,
      headers: buildCorsHeaders(origin)
    }
  );

}


/* =========================================================
   DEFAULT STEPS
========================================================= */

const DEFAULT_STEPS = [

  {
    id:'inquiry',
    title:'Inquiry Received',
    desc:'We’ve received your request.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'intake',
    title:'Discovery Call',
    desc:'Discuss needs, timeline, and budget.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'site_visit',
    title:'Site Visit & Measurements',
    desc:'On-site measurements and photos.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'design',
    title:'Design & Drawings',
    desc:'Concept & shop drawings prepared.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'quote',
    title:'Quote Shared',
    desc:'Fixed quote based on design.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'approval',
    title:'Approval / Contract',
    desc:'Client approval & contract execution.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'deposit',
    title:'Deposit Received',
    desc:'Deposit posted to start procurement.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'ordering',
    title:'Materials Ordered',
    desc:'Lumber, hardware, and finishes ordered.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'fabrication',
    title:'Fabrication',
    desc:'Cutting, joinery, and assembly in shop.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'finishing',
    title:'Finishing',
    desc:'Sanding, stain/paint, and top coat.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'schedule',
    title:'Install Scheduled',
    desc:'Install date coordinated with client.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'install',
    title:'Installation',
    desc:'On-site installation and fit.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'punch',
    title:'Punch List',
    desc:'Final walk-through & touch-ups.',
    note:'',
    date:'',
    done:false
  },

  {
    id:'complete',
    title:'Complete',
    desc:'Handover & warranty information.',
    note:'',
    date:'',
    done:false
  }

];


/* =========================================================
   HELPERS
========================================================= */

function parseMaybeJson(value) {

  if (
    value === null ||
    value === undefined
  ) {
    return value;
  }

  if (typeof value !== 'string') {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }

}


function normalizeStepStatus(step, fallbackDone = false) {

  const raw =
    String(
      step?.status ??
      step?.step_status ??
      step?.state ??
      ''
    )
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ');

  /*
   * Explicit 3-state status wins over the legacy done boolean.
   */
  if (
    raw === 'in progress' ||
    raw === 'inprogress' ||
    raw === 'progress' ||
    raw === 'active' ||
    raw === 'started'
  ) {
    return 'in_progress';
  }

  if (
    raw === 'done' ||
    raw === 'complete' ||
    raw === 'completed'
  ) {
    return 'done';
  }

  if (
    raw === 'not started' ||
    raw === 'notstarted' ||
    raw === 'pending' ||
    raw === 'todo' ||
    raw === 'to do' ||
    raw === 'waiting' ||
    raw === 'upcoming'
  ) {
    return 'not_started';
  }

  /*
   * Backward compatibility for existing projects that only
   * have done:true / done:false.
   */
  if (typeof step?.done === 'boolean') {
    return step.done
      ? 'done'
      : 'not_started';
  }

  if (typeof step?.completed === 'boolean') {
    return step.completed
      ? 'done'
      : 'not_started';
  }

  return fallbackDone
    ? 'done'
    : 'not_started';

}


function normalizeSteps(input) {

  input =
    parseMaybeJson(input);

  const byId =
    Object.create(null);

  (
    Array.isArray(input)
      ? input
      : []
  ).forEach(step => {

    if (
      step &&
      typeof step.id === 'string'
    ) {
      byId[step.id] = step;
    }

  });

  return DEFAULT_STEPS.map(defaultStep => {

    const saved =
      byId[defaultStep.id] || {};

    const status =
      normalizeStepStatus(
        saved,
        !!defaultStep.done
      );

    return {

      id:
        defaultStep.id,

      title:
        saved.title ??
        defaultStep.title,

      desc:
        saved.desc ??
        saved.description ??
        defaultStep.desc ??
        '',

      note:
        saved.note ??
        '',

      date:
        saved.date ??
        '',

      /*
       * NEW 3-STATE STEP STATUS
       *
       * not_started
       * in_progress
       * done
       */
      status:
        status,

      /*
       * Legacy field retained so older viewer/admin code
       * remains compatible.
       */
      done:
        status === 'done'

    };

  });

}



function normalizeTags(input) {

  input =
    parseMaybeJson(input);

  if (
    input === undefined ||
    input === null ||
    input === ''
  ) {
    return [];
  }

  let tags;

  if (Array.isArray(input)) {

    tags =
      input.map(tag =>
        String(tag).trim()
      );

  } else {

    tags =
      String(input)
        .split(',')
        .map(tag => tag.trim());

  }

  const seen =
    new Set();

  return tags.filter(tag => {

    if (!tag) {
      return false;
    }

    const key =
      tag.toLowerCase();

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;

  });

}


async function getProjectId(context) {

  const params =
    await context.params;

  return String(
    params?.id || ''
  ).trim();

}


/* =========================================================
   GET /api/project/[id]
   PUBLIC PROJECT LOOKUP

   IMPORTANT:
   - Public users can retrieve project progress.
   - Client email/phone are returned only to an authenticated
     admin request containing the correct x-admin-key.
========================================================= */

export async function GET(req, context) {

  const origin =
    req.headers.get('origin');

  try {

    const id =
      await getProjectId(context);

    if (!id) {

      return json(
        {
          error:'Project ID is required'
        },
        400,
        origin
      );

    }

    const { rows } =
      await sql`

        SELECT
          project_id,
          client_name,
          client_email,
          client_phone,
          notify_via,
          status,
          steps_json,
          tags_json,
          updated_at

        FROM projects

        WHERE project_id = ${id}

        LIMIT 1

      `;

    if (!rows.length) {

      return json(
        {
          error:'Project not found'
        },
        404,
        origin
      );

    }

    const row =
      rows[0];

    const steps =
      normalizeSteps(
        row.steps_json
      );

    const tags =
      normalizeTags(
        row.tags_json
      );

    const responseBody = {

      project_id:
        row.project_id,

      client_name:
        row.client_name,

      status:
        row.status,

      tags:
        tags,

      project_tags:
        tags,

      steps:
        steps,

      steps_json:
        steps,

      updated_at:
        row.updated_at

    };

    /*
     * Contact information is intentionally admin-only.
     */
    if (isAdminRequest(req)) {

      responseBody.client_email =
        row.client_email || '';

      responseBody.client_phone =
        row.client_phone || '';

      responseBody.notify_via =
        row.notify_via || 'email';

    }

    return json(
      responseBody,
      200,
      origin
    );

  } catch (err) {

    console.error(
      'GET project error:',
      err
    );

    return json(
      {
        error:'Database error',
        details:
          err instanceof Error
            ? err.message
            : String(err)
      },
      500,
      origin
    );

  }

}


/* =========================================================
   POST /api/project/[id]
   CREATE OR UPDATE SPECIFIC PROJECT
========================================================= */

export async function POST(req, context) {

  const origin =
    req.headers.get('origin');

  /*
   * Admin authentication
   */
  if (!isAdminRequest(req)) {

    return json(
      {
        error:'Unauthorized'
      },
      401,
      origin
    );

  }

  /*
   * Project ID
   */
  const id =
    await getProjectId(context);

  if (!id) {

    return json(
      {
        error:'Project ID is required'
      },
      400,
      origin
    );

  }

  /*
   * Request body
   */
  let body;

  try {

    body =
      await req.json();

  } catch {

    return json(
      {
        error:'Invalid JSON body'
      },
      400,
      origin
    );

  }

  /*
   * Fields
   */
  const client_name =
    String(
      body.client_name ??
      body.client ??
      ''
    ).trim();

  const client_email =
    String(
      body.client_email ??
      body.email ??
      ''
    ).trim();

  const client_phone =
    String(
      body.client_phone ??
      body.phone ??
      ''
    ).trim();

  const notify_via =
    String(
      body.notify_via ??
      body.notification_method ??
      'email'
    )
      .trim()
      .toLowerCase();

  const status =
    String(
      body.status ??
      'On Track'
    ).trim();

  if (!client_name) {

    return json(
      {
        error:'Client name is required'
      },
      400,
      origin
    );

  }

  const validNotificationMethods =
    new Set([
      'email',
      'sms',
      'both',
      'none'
    ]);

  if (
    !validNotificationMethods.has(
      notify_via
    )
  ) {

    return json(
      {
        error:'Invalid notification method'
      },
      400,
      origin
    );

  }

  const steps =
    normalizeSteps(
      body.steps ??
      body.steps_json
    );

  const tags =
    normalizeTags(
      body.tags ??
      body.project_tags
    );

  /*
   * UPSERT
   */
  try {

    const { rows } =
      await sql`

        INSERT INTO projects
        (
          project_id,
          client_name,
          client_email,
          client_phone,
          notify_via,
          status,
          steps_json,
          tags_json,
          updated_at
        )

        VALUES
        (
          ${id},
          ${client_name},
          ${client_email || null},
          ${client_phone || null},
          ${notify_via},
          ${status},
          CAST(${JSON.stringify(steps)} AS jsonb),
          CAST(${JSON.stringify(tags)} AS jsonb),
          NOW()
        )

        ON CONFLICT (project_id)

        DO UPDATE SET

          client_name =
            EXCLUDED.client_name,

          client_email =
            EXCLUDED.client_email,

          client_phone =
            EXCLUDED.client_phone,

          notify_via =
            EXCLUDED.notify_via,

          status =
            EXCLUDED.status,

          steps_json =
            EXCLUDED.steps_json,

          tags_json =
            EXCLUDED.tags_json,

          updated_at =
            NOW()

        RETURNING
          project_id,
          client_name,
          client_email,
          client_phone,
          notify_via,
          status,
          steps_json,
          tags_json,
          updated_at

      `;

    const row =
      rows[0];

    const savedSteps =
      normalizeSteps(
        row.steps_json
      );

    const savedTags =
      normalizeTags(
        row.tags_json
      );

    return json(
      {

        ok:true,

        project_id:
          row.project_id,

        client_name:
          row.client_name,

        client_email:
          row.client_email || '',

        client_phone:
          row.client_phone || '',

        notify_via:
          row.notify_via || 'email',

        status:
          row.status,

        tags:
          savedTags,

        project_tags:
          savedTags,

        steps:
          savedSteps,

        steps_json:
          savedSteps,

        updated_at:
          row.updated_at

      },
      200,
      origin
    );

  } catch (err) {

    console.error(
      'POST project error:',
      err
    );

    return json(
      {
        error:'Database error',
        details:
          err instanceof Error
            ? err.message
            : String(err)
      },
      500,
      origin
    );

  }

}


// Single-use delivery from the authenticated production app. This operation cannot create projects,
// edit contact information, change payment stages or trigger notifications.
const productionStages = new Set(['design','ordering','fabrication','finishing','schedule','install','punch','complete']);
export async function PATCH(req, context) {
  const ticket=req.headers.get('x-millmark-ticket');
  if(!ticket || !/^[a-f0-9]{64}$/.test(ticket))return json({error:'Unauthorized'},401);
  const id = await getProjectId(context);
  let input;
  try {
    const proof=await fetch('https://millmark.harwoodcarpentry.pro/api/project-status',{
      method:'POST',headers:{'x-millmark-redeem':ticket},cache:'no-store',
      redirect:'error',signal:AbortSignal.timeout(6500)
    });
    if(!proof.ok)return json({error:'Ticket rejected'},401);
    input=await proof.json();
    if(input?.projectId!==id)return json({error:'Project mismatch'},403);
  }catch{return json({error:'Could not confirm delivery'},503);}
  if (input.action==='createCommercial') {
    if (!/^HC-[0-9]{4}-[0-9]{3}$/.test(id) ||
        !/^[a-f0-9-]{36}$/.test(input.requestId) ||
        typeof input.client!=='string' || !input.client.trim() || input.client.length>140 ||
        !Array.isArray(input.completed) || input.completed.some(s=>!productionStages.has(s)))
      return json({error:'Invalid project'},400);
    const steps=normalizeSteps([]).map(step=>input.completed.includes(step.id)
      ? {...step,done:true,status:'done'} : step);
    // Keep the request token outside normalized public fields for safe retries.
    steps[0].creationRequest=input.requestId;
    const status=input.completed.includes('complete')?'Completed':input.completed.length?'In Progress':'Not Started';
    try {
      const inserted=await sql`
        INSERT INTO projects (project_id,client_name,notify_via,status,steps_json,tags_json,updated_at)
        VALUES (${id},${input.client},'none',${status},CAST(${JSON.stringify(steps)} AS jsonb),'["Commercial"]'::jsonb,NOW())
        ON CONFLICT (project_id) DO NOTHING RETURNING project_id`;
      if(!inserted.rows.length){
        const existing=await sql`SELECT project_id FROM projects WHERE project_id=${id}
          AND steps_json->0->>'creationRequest'=${input.requestId} AND client_name=${input.client}`;
        if(!existing.rows.length)return json({error:'ID already assigned'},409);
      }
      return json({ok:true,projectId:id},200);
    }catch{return json({error:'Project creation unavailable'},503);}
  }
  if (!id || !productionStages.has(input?.stage) ||
      !['done','not_started','in_progress'].includes(input.status) ||
      typeof input.note !== 'string' || input.note.length > 1000)
    return json({error:'Invalid stage update'},400);
  const conflict = () => json({error:'Refresh the project before updating.'},409);
  try {
    const {rows:[row]} = await sql`
      SELECT steps_json, steps_json::text AS snapshot, status
      FROM projects WHERE project_id = ${id}`;
    if (!row) return json({error:'Project not found'},404);
    const raw = parseMaybeJson(row.steps_json) ?? [];
    if (!Array.isArray(raw)) return conflict();
    const current = normalizeSteps(raw).find(s=>s.id===input.stage);
    const unchanged = current.status===input.status && current.note===input.note;
    if (unchanged) return json({ok:true},200);
    if (current.status!==input.previous?.status || current.note!==input.previous?.note ||
        current.title!==input.previous?.title) return conflict();
    const index = raw.findIndex(s=>s?.id===input.stage);
    if (raw.filter(s=>s?.id===input.stage).length>1) return conflict();
    raw[index<0?raw.length:index] = {
      ...(index<0?current:raw[index]),status:input.status,
      done:input.status==='done',note:input.note
    };
    // Preserve administrative flags and the independently scheduled stages.
    let status = row.status;
    if (input.stage==='complete') {
      if (input.status==='done') status='Completed';
      else if (/^complete[d]?$/i.test(status)) status='In Progress';
    } else if (/^not started$/i.test(status) && input.status!=='not_started') status='In Progress';
    const updated = await sql`
      UPDATE projects SET steps_json=CAST(${JSON.stringify(raw)} AS jsonb),
        updated_at=NOW(),status=${status}
      WHERE project_id=${id} AND steps_json::text IS NOT DISTINCT FROM ${row.snapshot}
        AND status IS NOT DISTINCT FROM ${row.status}
      RETURNING project_id`;
    return updated.rows.length ? json({ok:true},200) : conflict();
  } catch {
    return json({error:'Stage update unavailable'},503);
  }
}
