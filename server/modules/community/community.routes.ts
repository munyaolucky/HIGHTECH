import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import {
  createCommunityModuleSeed,
  type CommunityModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  ClubMembership,
  ElectionCandidate,
  ElectionDispute,
  ElectionStage,
} from '../../../src/types/community.ts';

const router = Router();
router.use(requirePortalAuth);

const STAGE_ORDER: ElectionStage[] = [
  'DRAFT',
  'NOMINATIONS_OPEN',
  'NOMINATIONS_CLOSED',
  'VOTING_OPEN',
  'VOTING_CLOSED',
  'RESULTS_PUBLISHED',
];

function getCommunityState(): CommunityModuleState {
  const db = getDb();
  if (!db.communityState) {
    db.communityState = cleanOperationalSliceIfNoDemo('communityState', createCommunityModuleSeed());
    saveDb(db);
  }
  return db.communityState;
}

function isElectionManager(req: Request): boolean {
  return ['STUDENT_AFFAIRS', 'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ADMIN'].includes(
    req.staffUser?.role ?? ''
  );
}

router.get('/state', (req: Request, res: Response) => {
  const state = getCommunityState();
  const actor = resolveActorIdentity(req)!;
  const manager = isElectionManager(req);
  const regNo = (actor.regNo ?? '').toUpperCase();

  // Compute tallies strictly by election visibility (never expose raw ballots or voter mapping)
  const tallies: Record<string, Record<string, Record<string, number>>> = {};
  for (const election of state.elections) {
    const canSeeTallies =
      election.stage === 'RESULTS_PUBLISHED' ||
      (manager && ['VOTING_CLOSED', 'RESULTS_PUBLISHED'].includes(election.stage));
    if (!canSeeTallies) continue;

    const byPos: Record<string, Record<string, number>> = {};
    for (const v of state.votes.filter((vote) => vote.electionId === election.id)) {
      if (!byPos[v.positionId]) byPos[v.positionId] = {};
      byPos[v.positionId][v.candidateId] = (byPos[v.positionId][v.candidateId] ?? 0) + 1;
    }
    tallies[election.id] = byPos;
  }

  const alumni = manager
    ? state.alumni
    : state.alumni.filter(
        (a) =>
          (a.publicConsent && a.staffApproved) ||
          (regNo && a.studentRegNo.toUpperCase() === regNo)
      );

  const participations = manager
    ? state.participations.map((p) => ({
        electionId: p.electionId,
        voterStudentRegNo: p.voterStudentRegNo,
        hasVoted: p.hasVoted,
      }))
    : state.participations
        .filter((p) => regNo && p.voterStudentRegNo.toUpperCase() === regNo)
        .map((p) => ({
          electionId: p.electionId,
          voterStudentRegNo: p.voterStudentRegNo,
          hasVoted: p.hasVoted,
        }));

  res.json({
    success: true,
    data: {
      elections: state.elections,
      candidates: state.candidates,
      participations,
      ballotsCount: state.ballots.length,
      tallies,
      disputes: manager
        ? state.disputes
        : state.disputes.filter((d) => regNo && d.submittedByRegNo.toUpperCase() === regNo),
      clubs: state.clubs,
      memberships: manager
        ? state.memberships
        : state.memberships.filter((m) => regNo && m.studentRegNo.toUpperCase() === regNo),
      events: state.events,
      projects: state.projects,
      alumni,
    },
  });
});

router.post('/elections/:id/advance', (req: Request, res: Response) => {
  if (!isElectionManager(req)) {
    res.status(403).json({ success: false, error: 'Election Manager authorization required.' });
    return;
  }
  const db = getDb();
  const state = getCommunityState();
  const election = state.elections.find((e) => e.id === String(req.params.id));
  if (!election) {
    res.status(404).json({ success: false, error: 'Election not found.' });
    return;
  }

  const currentIdx = STAGE_ORDER.indexOf(election.stage);
  const requestedStage = req.body?.stage
    ? (String(req.body.stage).toUpperCase() as ElectionStage)
    : STAGE_ORDER[currentIdx + 1];
  const nextIdx = STAGE_ORDER.indexOf(requestedStage);

  if (nextIdx === -1 || nextIdx !== currentIdx + 1) {
    res.status(409).json({
      success: false,
      error: `Invalid election transition from ${election.stage} to ${requestedStage ?? 'END'}.`,
    });
    return;
  }

  if (election.stage === 'NOMINATIONS_OPEN' && requestedStage === 'NOMINATIONS_CLOSED') {
    const pendingCandidates = state.candidates.filter(
      (c) => c.electionId === election.id && c.status === 'PENDING'
    );
    if (pendingCandidates.length > 0) {
      res.status(409).json({
        success: false,
        error: `Cannot close nominations while ${pendingCandidates.length} candidate(s) remain PENDING review.`,
      });
      return;
    }
  }

  election.stage = requestedStage;
  const actor = resolveActorIdentity(req)!;
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'ELECTION_STAGE_ADVANCED',
    description: `Election "${election.title}" advanced to ${nextIdx >= 0 ? requestedStage : election.stage}.`,
  });
  saveDb(db);
  res.json({ success: true, data: election });
});

router.post('/elections/:id/nominate', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const election = state.elections.find((e) => e.id === String(req.params.id));
  if (!election) {
    res.status(404).json({ success: false, error: 'Election not found.' });
    return;
  }
  if (election.stage !== 'NOMINATIONS_OPEN') {
    res.status(409).json({
      success: false,
      error: `Nominations are not open (election stage is ${election.stage}).`,
    });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const positionId = String(req.body?.positionId ?? '');
  const manifesto = String(req.body?.manifesto ?? '').trim();
  const studentRegNo = (
    req.body?.studentRegNo && isElectionManager(req)
      ? String(req.body.studentRegNo)
      : actor.regNo ?? 'UNKNOWN'
  ).toUpperCase();

  if (!positionId || !manifesto || !election.positions.some((p) => p.id === positionId)) {
    res.status(400).json({ success: false, error: 'Valid positionId and manifesto are required.' });
    return;
  }

  const candidate: ElectionCandidate = {
    id: `cand-${crypto.randomUUID().slice(0, 6)}`,
    electionId: election.id,
    positionId,
    studentRegNo,
    studentName: String(req.body?.studentName ?? actor.name),
    manifesto,
    status: 'PENDING',
  };
  state.candidates.unshift(candidate);
  saveDb(db);
  res.status(201).json({ success: true, data: candidate });
});

router.patch('/candidates/:id/review', (req: Request, res: Response) => {
  if (!isElectionManager(req)) {
    res.status(403).json({ success: false, error: 'Election Manager permission required.' });
    return;
  }
  const db = getDb();
  const state = getCommunityState();
  const candidate = state.candidates.find((c) => c.id === String(req.params.id));
  if (!candidate) {
    res.status(404).json({ success: false, error: 'Candidate not found.' });
    return;
  }
  const status = String(req.body?.status ?? 'APPROVED').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    res.status(400).json({ success: false, error: 'Status must be APPROVED or REJECTED.' });
    return;
  }
  candidate.status = status as 'APPROVED' | 'REJECTED';
  saveDb(db);
  res.json({ success: true, data: candidate });
});

router.post('/elections/:id/vote', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const election = state.elections.find((e) => e.id === String(req.params.id));
  if (!election) {
    res.status(404).json({ success: false, error: 'Election not found.' });
    return;
  }
  if (election.stage !== 'VOTING_OPEN') {
    res.status(409).json({
      success: false,
      error: `Voting is closed (current stage: ${election.stage}).`,
    });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const voterRegNo = (actor.regNo ?? '').trim().toUpperCase();
  if (!voterRegNo || !election.eligibleVotersSnapshot.map((r) => r.toUpperCase()).includes(voterRegNo)) {
    res.status(403).json({
      success: false,
      error: 'Voter registration number is not on the eligible voter roll for this election.',
    });
    return;
  }

  const participation = state.participations.find(
    (p) =>
      p.electionId === election.id &&
      p.voterStudentRegNo.toUpperCase() === voterRegNo
  );
  if (!participation) {
    res.status(403).json({ success: false, error: 'Voter roll entry missing.' });
    return;
  }
  if (participation.hasVoted) {
    res.status(409).json({
      success: false,
      error: 'Duplicate vote rejected: this student has already cast their secret ballot.',
    });
    return;
  }

  const selections = Array.isArray(req.body?.selections)
    ? (req.body.selections as Array<{ positionId: string; candidateId: string }>)
    : [];
  if (selections.length === 0) {
    res.status(400).json({ success: false, error: 'At least one position selection is required.' });
    return;
  }

  const seenPositions = new Set<string>();
  for (const sel of selections) {
    if (!sel.positionId || !sel.candidateId || seenPositions.has(sel.positionId)) {
      res.status(400).json({ success: false, error: 'Invalid or duplicate position selection.' });
      return;
    }
    const validCandidate = state.candidates.find(
      (c) =>
        c.id === sel.candidateId &&
        c.electionId === election.id &&
        c.positionId === sel.positionId &&
        c.status === 'APPROVED'
    );
    if (!validCandidate) {
      res.status(400).json({
        success: false,
        error: `Selected candidate ${sel.candidateId} is not approved for position ${sel.positionId}.`,
      });
      return;
    }
    seenPositions.add(sel.positionId);
  }

  // SECRET BALLOT GUARANTEE:
  // 1) Mark ONLY hasVoted = true on participation (zero ballotId, zero timestamp).
  // 2) Insert anonymous ballot & vote rows linked ONLY to random UUID ballotId.
  participation.hasVoted = true;
  const anonymousBallotId = `blt-${crypto.randomUUID()}`;
  state.ballots.push({
    ballotId: anonymousBallotId,
    electionId: election.id,
  });
  for (const sel of selections) {
    state.votes.push({
      id: `vt-${crypto.randomUUID()}`,
      ballotId: anonymousBallotId,
      electionId: election.id,
      positionId: sel.positionId,
      candidateId: sel.candidateId,
    });
  }

  saveDb(db);
  res.status(201).json({
    success: true,
    data: {
      recorded: true,
      electionId: election.id,
      positionsVoted: selections.length,
    },
  });
});

router.post('/elections/:id/disputes', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const actor = resolveActorIdentity(req)!;
  const subject = String(req.body?.subject ?? '').trim();
  const details = String(req.body?.details ?? '').trim();
  if (!subject || !details) {
    res.status(400).json({ success: false, error: 'Dispute subject and details are required.' });
    return;
  }
  const dispute: ElectionDispute = {
    id: `disp-${crypto.randomUUID().slice(0, 6)}`,
    electionId: String(req.params.id),
    submittedByRegNo: (actor.regNo ?? actor.id).toUpperCase(),
    subject,
    details,
    status: 'OPEN',
  };
  state.disputes.unshift(dispute);
  saveDb(db);
  res.status(201).json({ success: true, data: dispute });
});

router.patch('/disputes/:id/resolve', (req: Request, res: Response) => {
  if (!isElectionManager(req)) {
    res.status(403).json({ success: false, error: 'Election Manager permission required.' });
    return;
  }
  const db = getDb();
  const state = getCommunityState();
  const dispute = state.disputes.find((d) => d.id === String(req.params.id));
  if (!dispute) {
    res.status(404).json({ success: false, error: 'Dispute not found.' });
    return;
  }
  dispute.status = req.body?.status === 'DISMISSED' ? 'DISMISSED' : 'RESOLVED';
  dispute.resolutionNote = String(req.body?.resolutionNote ?? 'Reviewed by Electoral Commission.');
  saveDb(db);
  res.json({ success: true, data: dispute });
});

router.post('/clubs/:id/join', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const club = state.clubs.find((c) => c.id === String(req.params.id));
  if (!club) {
    res.status(404).json({ success: false, error: 'Club not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const studentRegNo = (actor.regNo ?? actor.id).toUpperCase();
  if (
    state.memberships.some(
      (m) => m.clubId === club.id && m.studentRegNo.toUpperCase() === studentRegNo
    )
  ) {
    res.status(409).json({ success: false, error: 'Membership request already exists for this club.' });
    return;
  }
  const membership: ClubMembership = {
    id: `mem-${crypto.randomUUID().slice(0, 6)}`,
    clubId: club.id,
    studentRegNo,
    studentName: actor.name,
    status: 'PENDING',
  };
  state.memberships.unshift(membership);
  saveDb(db);
  res.status(201).json({ success: true, data: membership });
});

router.patch('/memberships/:id/review', (req: Request, res: Response) => {
  if (!isElectionManager(req)) {
    res.status(403).json({ success: false, error: 'Student Affairs or Registrar role required.' });
    return;
  }
  const db = getDb();
  const state = getCommunityState();
  const mem = state.memberships.find((m) => m.id === String(req.params.id));
  if (!mem) {
    res.status(404).json({ success: false, error: 'Club membership not found.' });
    return;
  }
  mem.status = req.body?.status ?? 'APPROVED';
  saveDb(db);
  res.json({ success: true, data: mem });
});

router.post('/events/:id/register', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const ev = state.events.find((e) => e.id === String(req.params.id));
  if (!ev) {
    res.status(404).json({ success: false, error: 'Community event not found.' });
    return;
  }
  if (ev.status !== 'PUBLISHED') {
    res.status(409).json({ success: false, error: 'Event registration is closed.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const studentRegNo = (actor.regNo ?? actor.id).toUpperCase();
  if (ev.registrations.some((r) => r.studentRegNo.toUpperCase() === studentRegNo)) {
    res.status(409).json({ success: false, error: 'Already registered for this event.' });
    return;
  }
  if (ev.registrations.length >= ev.capacity) {
    res.status(409).json({ success: false, error: 'Event capacity reached.' });
    return;
  }
  ev.registrations.push({
    studentRegNo,
    studentName: actor.name,
    status: 'REGISTERED',
  });
  saveDb(db);
  res.status(201).json({ success: true, data: ev });
});

router.post('/projects/:id/volunteer', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const proj = state.projects.find((p) => p.id === String(req.params.id));
  if (!proj) {
    res.status(404).json({ success: false, error: 'Volunteer project not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const studentRegNo = (actor.regNo ?? actor.id).toUpperCase();
  if (proj.volunteers.some((v) => v.studentRegNo.toUpperCase() === studentRegNo)) {
    res.status(409).json({ success: false, error: 'Already applied to this project.' });
    return;
  }
  proj.volunteers.push({
    studentRegNo,
    studentName: actor.name,
    status: 'APPLIED',
  });
  saveDb(db);
  res.status(201).json({ success: true, data: proj });
});

router.patch('/alumni/:id/consent', (req: Request, res: Response) => {
  const db = getDb();
  const state = getCommunityState();
  const profile = state.alumni.find((a) => a.id === String(req.params.id));
  if (!profile) {
    res.status(404).json({ success: false, error: 'Alumni profile not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  const isOwner = actor.regNo && profile.studentRegNo.toUpperCase() === actor.regNo.toUpperCase();
  if (!isOwner && !isElectionManager(req)) {
    res.status(403).json({ success: false, error: 'Not authorized to update alumni consent.' });
    return;
  }
  if (req.body?.publicConsent !== undefined) {
    profile.publicConsent = Boolean(req.body.publicConsent);
  }
  if (req.body?.staffApproved !== undefined && isElectionManager(req)) {
    profile.staffApproved = Boolean(req.body.staffApproved);
  }
  saveDb(db);
  res.json({ success: true, data: profile });
});

export default router;
