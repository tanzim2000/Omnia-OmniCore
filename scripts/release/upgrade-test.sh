#!/usr/bin/env bash
# scripts/release/upgrade-test.sh
# Proves a new OmniCore can be upgraded to, the way a real install does it,
# before anybody hears of it. Run by the release workflow (.github/workflows/
# Release OmniCore.yml) once per way people upgrade; runs on any machine
# with Docker too.
#
#   scripts/release/upgrade-test.sh <from version> <candidate image> <candidate version>
#   scripts/release/upgrade-test.sh 1.20.1 omnicore-candidate:2.0.2 2.0.2
#
# WHY IT EXISTS
#
# 2.0.0 passed every test and still couldn't be upgraded to: started by a
# real upgrade, it ran Getting Started, whose gate turned Docker's health
# check away, and the update put 1.20.1 back every time. The tests run
# OmniCore's code in pieces; nothing ran the real thing. This does.
#
# WHAT IT DOES
#
#   1. Starts a private registry on this machine (localhost:5000). The old
#      version runs from it rather than from GHCR, as
#      localhost:5000/omnia-omnicore:<its major>, so when its updater asks
#      for ":2" it asks here, and finds the candidate. Nothing is published,
#      and the old updater's own code runs untouched.
#   2. Starts the old RELEASED image, pulled from GHCR, with a real
#      compose file and the Docker socket, as docker-compose.yml does, and
#      waits for it to be healthy and done with its first update check.
#   3. Gives it something to keep: a face with a widget.
#   4. Has the old version install the candidate with its own updater,
#      the function Settings' button calls (applyMajorUpgrade for a new
#      major, applyUpdate within one). Only the button itself is skipped:
#      the sign-in in front of it differs by version.
#   5. Waits for the helper container the updater starts, and checks:
#        - the helper finished without putting the old version back
#        - the candidate is running and Docker calls it healthy
#        - /health answers, with the candidate's version and the face
#        - /version answers (the OLD version's Updates page follows the
#          restart with it) and /events answers (the OLD version's
#          dashboards reload when it reconnects): what 2.0.1 missed
#        - the face and its widget came across
#        - a new major: the compose file now names the new major, with
#          its .before-<version> copy; within one, it's left alone
#        - `docker compose up -d` afterwards keeps the candidate (what
#          sent a server back to 1.x when the compose file wasn't changed)
#
# Exits 0 when all of that holds; otherwise prints what it found (the
# helper's log ends with the new version's last lines) and exits 1.
# Cleans up after itself either way.

set -euo pipefail

FROM="${1:?the version to upgrade from, e.g. 1.20.1}"
CANDIDATE_IMAGE="${2:?the candidate image, e.g. omnicore-candidate:2.0.2}"
CANDIDATE="${3:?the version of the candidate, e.g. 2.0.2}"

# Plain version numbers only: they end up in image names and commands
for version in "$FROM" "$CANDIDATE"; do
	if ! [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
		echo "Not a version: $version" >&2
		exit 2
	fi
done

FROM_MAJOR="${FROM%%.*}"
CANDIDATE_MAJOR="${CANDIDATE%%.*}"

if [ "$CANDIDATE_MAJOR" -eq $((FROM_MAJOR + 1)) ]; then
	KIND="major"
elif [ "$CANDIDATE_MAJOR" -eq "$FROM_MAJOR" ]; then
	KIND="update"
else
	echo "$FROM to $CANDIDATE is neither an update nor the next major version" >&2
	exit 2
fi

# Where things are. Ports are offset from OmniCore's own (3000, 4000, 4001)
# so this never collides with a real OmniCore on the same machine.
PUBLISHED="ghcr.io/tanzim2000/omnia-omnicore"
REGISTRY="localhost:5000"
LOCAL="$REGISTRY/omnia-omnicore"
NAME="omnicore-upgrade-test"
PROJECT="omnicore-upgrade-test"
REGISTRY_NAME="omnicore-upgrade-registry"
ADMIN_PORT=13000
WELCOME_PORT=14000
FACE_PORT=14001

WORK="$(mktemp -d)"
COMPOSE="$WORK/compose.yaml"

say() { printf '\n== %s\n' "$*"; }
fail() {
	printf '\nFAILED: %s\n' "$*" >&2
	show_logs
	exit 1
}

# What the helper and OmniCore said, for a failure
show_logs() {
	local helper
	helper="$(docker ps -a -q --filter "name=$NAME-updater-" | head -1 || true)"
	if [ -n "$helper" ]; then
		printf '\n-- The updater helper said:\n' >&2
		docker logs "$helper" >&2 2>&1 || true
	fi
	printf '\n-- OmniCore said (last 80 lines):\n' >&2
	docker logs --tail 80 "$NAME" >&2 2>&1 || true
}

# Everything this made goes, however it ends
# (by name and by Compose's project label, so it works with no compose
# file too, as at the start, clearing what an earlier run left)
cleanup() {
	# OmniCore, the updater's helper, and any container a failed swap left
	docker ps -a -q --filter "name=$NAME" | xargs -r docker rm -f >/dev/null 2>&1 || true
	docker ps -a -q --filter "label=com.docker.compose.project=$PROJECT" | xargs -r docker rm -f >/dev/null 2>&1 || true
	# Its data: a run must never start on what an earlier one left
	docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" | xargs -r docker volume rm -f >/dev/null 2>&1 || true
	docker network ls -q --filter "label=com.docker.compose.project=$PROJECT" | xargs -r docker network rm >/dev/null 2>&1 || true
	# -v: the registry keeps its images in a volume of its own
	docker rm -f -v "$REGISTRY_NAME" >/dev/null 2>&1 || true
	rm -rf "$WORK"
}
trap cleanup EXIT

# Docker's verdict on a container: healthy, unhealthy, starting, or missing
health() {
	docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$1" 2>/dev/null || echo missing
}

# Wait until a container is healthy, up to $2 seconds
wait_healthy() {
	local waited=0
	while [ "$waited" -lt "$2" ]; do
		[ "$(health "$1")" = "healthy" ] && return 0
		sleep 3
		waited=$((waited + 3))
	done
	return 1
}

# Run a line of Node inside OmniCore, with its own code
in_omnicore() {
	docker exec "$NAME" node -e "$1"
}

say "Upgrading $FROM to $CANDIDATE ($KIND), the way an install does"

# --- 1. The private registry --------------------------------------------
cleanup
WORK="$(mktemp -d)"
COMPOSE="$WORK/compose.yaml"

docker run -d --name "$REGISTRY_NAME" -p 127.0.0.1:5000:5000 registry:2 >/dev/null
for _ in $(seq 1 20); do
	curl -sf "http://$REGISTRY/v2/" >/dev/null && break
	sleep 1
done

# The old version, as its own major's tag, from the private registry
say "Pulling $FROM, as released"
docker pull -q "$PUBLISHED:$FROM" >/dev/null
docker tag "$PUBLISHED:$FROM" "$LOCAL:$FROM_MAJOR"
docker push -q "$LOCAL:$FROM_MAJOR" >/dev/null

# A new major can be waiting from the start: the old version only ever
# installs one when told to. An update within the same major waits until
# the old version has started (step 4), or its own first check could find
# it first.
if [ "$KIND" = "major" ]; then
	docker tag "$CANDIDATE_IMAGE" "$LOCAL:$CANDIDATE_MAJOR"
	docker push -q "$LOCAL:$CANDIDATE_MAJOR" >/dev/null
fi

# The updater pulls this fresh, and keeps going with a copy already here
# if it can't (Docker Hub's limit on anonymous downloads)
docker pull -q docker:cli >/dev/null || true

# --- 2. The old version, started the way docker-compose.yml starts it -----
cat >"$COMPOSE" <<EOF
services:
  omnicore:
    image: $LOCAL:$FROM_MAJOR
    container_name: $NAME
    restart: unless-stopped
    ports:
      - "$ADMIN_PORT:3000"
      - "$WELCOME_PORT:4000"
      - "$FACE_PORT:4001"
    volumes:
      - omnicore-data:/app/data
      - omnicore-modules:/app/modules
      - omnicore-themes:/app/themes
      - /var/run/docker.sock:/var/run/docker.sock

volumes:
  omnicore-data:
  omnicore-modules:
  omnicore-themes:
EOF

say "Starting $FROM"
docker compose -p "$PROJECT" -f "$COMPOSE" up -d --quiet-pull
wait_healthy "$NAME" 180 || fail "$FROM didn't become healthy on its own"

# Its first update check comes about 45 seconds after it starts. Let it
# finish first, so it can't race the update started below.
for _ in $(seq 1 60); do
	docker logs "$NAME" 2>&1 | grep -qE "Core check|Core update" && break
	sleep 3
done
sleep 3

# --- 3. Something to keep ------------------------------------------------
say "Giving $FROM a face with a widget"
in_omnicore 'require("/app/core/face-store").createFace("Upgrade test", "", "", [{ module: "weather", label: "Here" }]);'

# --- 4. The candidate, installed by the old version's own updater ---------
if [ "$KIND" = "update" ]; then
	docker tag "$CANDIDATE_IMAGE" "$LOCAL:$CANDIDATE_MAJOR"
	docker push -q "$LOCAL:$CANDIDATE_MAJOR" >/dev/null
	CALL="applyUpdate(\"$CANDIDATE\")"
else
	CALL="applyMajorUpgrade(\"$CANDIDATE\")"
fi

say "$FROM installs $CANDIDATE: coreUpdater.$CALL"
# It hands over to a helper container and returns; the helper then stops
# this very container, which can cut the exec short. So its exit code
# isn't the verdict: the helper's is.
in_omnicore "require('/app/core/core-updater').$CALL.then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e.message); process.exit(1); });" || true

# --- 5. What happened ----------------------------------------------------
HELPER=""
for _ in $(seq 1 60); do
	HELPER="$(docker ps -a -q --filter "name=$NAME-updater-" | head -1)"
	[ -n "$HELPER" ] && break
	sleep 2
done
[ -n "$HELPER" ] || fail "the updater never started its helper container"

say "Waiting for the helper (it gives the new version up to 150 seconds)"
STATUS="$(timeout 600 docker wait "$HELPER" || echo timeout)"
docker logs "$HELPER" 2>&1 | sed 's/^/   helper: /'
[ "$STATUS" = "0" ] || fail "the helper ended with $STATUS: the old version was put back"

wait_healthy "$NAME" 120 || fail "$CANDIDATE isn't healthy after the swap"

IMAGE="$(docker inspect --format '{{.Config.Image}}' "$NAME")"
[ "$IMAGE" = "$LOCAL:$CANDIDATE_MAJOR" ] || fail "running $IMAGE, not $LOCAL:$CANDIDATE_MAJOR"

say "Checking $CANDIDATE"

# Docker's health check, as Docker asks it
HEALTH="$(curl -sf "http://127.0.0.1:$WELCOME_PORT/health")" || fail "/health didn't answer"
echo "   /health: $HEALTH"
echo "$HEALTH" | grep -q '"status":"ok"' || fail "/health isn't ok"
echo "$HEALTH" | grep -q "\"version\":\"v$CANDIDATE\"" || fail "/health doesn't say v$CANDIDATE"
echo "$HEALTH" | grep -q '"faces":1' || fail "the face didn't come across"

# What the old version's Updates page asks while OmniCore restarts
VERSION="$(curl -sf "http://127.0.0.1:$ADMIN_PORT/version")" || fail "/version didn't answer: the old Updates page would wait and give up"
echo "   /version: $VERSION"
echo "$VERSION" | grep -q "\"version\":\"$CANDIDATE\"" || fail "/version doesn't say $CANDIDATE"

# What the old version's dashboards reconnect to. A stream: it never
# ends by itself, so curl gives up after 3 seconds; the status is what counts.
EVENTS="$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "http://127.0.0.1:$FACE_PORT/events" || true)"
echo "   /events: $EVENTS"
[ "$EVENTS" = "200" ] || fail "/events answered $EVENTS: a screen left on the old version would never reload"

# The face and its widget, read by the candidate's own code
in_omnicore '
	const faces = require("/app/core/face-store").readFaces();
	const face = faces.find((f) => f.name === "Upgrade test");
	if (!face || face.instances.length !== 1 || face.instances[0].module !== "weather") {
		console.error("faces now: " + JSON.stringify(faces));
		process.exit(1);
	}
	console.log("   the face and its widget: there");
' || fail "the face or its widget didn't come across"

# The compose file: kept in step for a new major, left alone otherwise
if [ "$KIND" = "major" ]; then
	grep -qE "^[[:space:]]*image:[[:space:]]*$LOCAL:$CANDIDATE_MAJOR[[:space:]]*$" "$COMPOSE" ||
		fail "the compose file still says: $(grep image: "$COMPOSE")"
	[ -f "$COMPOSE.before-$CANDIDATE" ] || fail "no compose.yaml.before-$CANDIDATE copy"
	echo "   compose file: now $LOCAL:$CANDIDATE_MAJOR, with its .before-$CANDIDATE copy"
else
	grep -qE "^[[:space:]]*image:[[:space:]]*$LOCAL:$FROM_MAJOR[[:space:]]*$" "$COMPOSE" ||
		fail "the compose file changed within a major version: $(grep image: "$COMPOSE")"
	echo "   compose file: left alone"
fi

# Compose run again keeps the candidate (after a major upgrade it may make
# the container again, from the new major: that's fine, it's the same
# version). What must never happen is going back.
say "docker compose up -d, again"
docker compose -p "$PROJECT" -f "$COMPOSE" up -d --quiet-pull
wait_healthy "$NAME" 180 || fail "not healthy after docker compose up -d"
AGAIN="$(curl -sf "http://127.0.0.1:$WELCOME_PORT/health")" || fail "/health didn't answer after docker compose up -d"
echo "$AGAIN" | grep -q "\"version\":\"v$CANDIDATE\"" || fail "docker compose up -d went back: $AGAIN"
echo "   still $CANDIDATE"

say "PASSED: $FROM upgrades to $CANDIDATE"
