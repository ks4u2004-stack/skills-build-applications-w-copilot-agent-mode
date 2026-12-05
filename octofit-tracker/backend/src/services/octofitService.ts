import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Valid activity input is required', 400);
  const { userId, teamId, type, minutes } = input as Record<string, unknown>;

  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw httpError('Valid userId and teamId are required', 400);
  }
  if (typeof type !== 'string' || !type.trim()) throw httpError('Activity type is required', 400);
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError('Minutes must be a positive number', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError('User not found', 404);
  if (!team) throw httpError('Team not found', 404);

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Valid team input is required', 400);
  const { name, mascot, members } = input as Record<string, unknown>;

  if (typeof name !== 'string' || !name.trim()) throw httpError('Team name is required', 400);
  if (typeof mascot !== 'string' || !mascot.trim()) throw httpError('Team mascot is required', 400);

  const memberIds = members === undefined ? [] : members;
  if (!Array.isArray(memberIds) || memberIds.some((id) => !isObjectId(id))) {
    throw httpError('Team members must be valid user IDs', 400);
  }
  const existingUsers = await User.find({ _id: { $in: memberIds } }).select('_id').lean();
  if (existingUsers.length !== memberIds.length) throw httpError('One or more team members were not found', 404);

  const team = await Team.create({ name: name.trim(), mascot: mascot.trim(), members: memberIds });
  if (memberIds.length > 0) {
    await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  }
  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({
    _id: { $in: totals.map((entry) => entry._id) },
  }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || !userEmail.trim()) {
    throw httpError('A valid user email is required', 400);
  }
  const user = await User.findOne({ email: userEmail.trim() }).lean();
  if (!user) throw httpError('User not found', 404);

  const recentActivity = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();
  const recentTypes = new Set(recentActivity.map((activity) => activity.type.toLowerCase()));
  let focus = user.fitnessGoal;

  if (recentTypes.has('run') || recentTypes.has('walk') || recentTypes.has('cycle')) focus = 'endurance';
  if (recentTypes.has('strength')) focus = 'strength';

  const workouts = await Workout.find({}).lean();
  const matching = workouts.find((workout) => workout.focus === focus);
  const fallback = workouts.find((workout) => workout.focus === user.fitnessGoal) ?? workouts[0];
  const suggestion = matching ?? fallback;

  if (!suggestion) return [];
  const reason = recentTypes.size > 0
    ? `Matched to recent ${[...recentTypes].join(', ')} activity for your ${focus} goal`
    : `Matched to your ${focus} fitness goal`;
  return [{ ...suggestion, reason }];
}

export { User };
