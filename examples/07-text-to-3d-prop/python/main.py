"""Turn a description into a textured GLB: a text-to-3d mesh, then a retexture task that paints it."""

import argparse
import json
import os
import re
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))  # so `shared` imports
from shared.python.meshy import Meshy, MeshyAPIError

DIRECTORY = Path(__file__).resolve().parent
SAMPLE_PROMPT = (
    "A retro toy rocket ship: a rounded silver body with a red nose cone, three red tail fins, "
    "a round porthole window on the side, standing upright on its fins. Stylized hand-painted game prop."
)
OUTPUT = DIRECTORY / "output"


def save_state(path: Path, state: dict) -> None:
    """Atomically checkpoint only the description and task IDs, never signed URLs or keys."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
            temporary = Path(f.name)
            json.dump(state, f, indent=2)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


@contextmanager
def creating(path: Path, state: dict, stage: str):
    """Mark `stage` as being created, and clear the mark if the API refuses the POST, which creates no task."""
    state["creating"] = stage
    save_state(path, state)  # if POST is interrupted, do not blindly repeat it
    try:
        yield
    except MeshyAPIError as error:
        if error.refused:
            state["creating"] = None
            save_state(path, state)
        raise


def load_state(path: Path, prompt: str | None) -> dict:
    state = json.loads(path.read_text())
    keys = {"version", "prompt", "mesh_task_id", "texture_task_id", "creating"}
    if not isinstance(state, dict) or set(state) != keys or type(state["version"]) is not int or state["version"] != 2:
        raise ValueError("Invalid run.json schema; expected a version 2 checkpoint")
    if not isinstance(state["prompt"], str) or not state["prompt"].strip():
        raise ValueError("Invalid prompt in run.json")
    for key in ("mesh_task_id", "texture_task_id"):
        value = state[key]
        if value is not None and (not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,200}", value)):
            raise ValueError(f"Invalid {key} in run.json")
    if state["texture_task_id"] and not state["mesh_task_id"]:
        raise ValueError("run.json has a texture task without a mesh task")
    if state["creating"] not in (None, "mesh", "texture"):
        raise ValueError("Invalid creating marker in run.json")
    if prompt is not None and prompt != state["prompt"]:
        raise ValueError("Prompt differs from run.json; resume with its original prompt")
    if state["creating"] is not None:
        raise ValueError(
            f"Creation outcome for {state['creating']} is unknown. Check Meshy task history, "
            "recover its task ID in run.json, and set creating to null before resuming. "
            "No new task was created by this resume attempt."
        )
    return state


def run(prompt: str | None = None, resume: bool = False, output: Path = OUTPUT, client: Meshy | None = None) -> None:
    if prompt is not None and not prompt.strip():
        raise ValueError("Description cannot be empty")
    if prompt is not None and len(prompt) > 800:
        raise ValueError("Description must be 800 characters or fewer")
    checkpoint = output / "run.json"
    if resume:
        state = load_state(checkpoint, prompt)  # validate before opening a client
    else:
        if checkpoint.exists():
            raise ValueError("output/run.json already exists. Use --resume, or archive/remove output to start a new paid run.")
        state = {"version": 2, "prompt": prompt or SAMPLE_PROMPT, "mesh_task_id": None, "texture_task_id": None, "creating": None}
    client = client if client is not None else Meshy()  # reads MESHY_API_KEY from .env

    mesh_id = state["mesh_task_id"]
    if mesh_id is None:
        with creating(checkpoint, state, "mesh"):
            mesh_id = client.create(
                "text-to-3d",
                {
                    "prompt": state["prompt"],
                    "should_texture": False,
                    "should_remesh": False,
                    "target_formats": ["glb"],
                },
            )
        state.update(mesh_task_id=mesh_id, creating=None)
        save_state(checkpoint, state)
    mesh = None
    texture_id = state["texture_task_id"]
    if texture_id is None:
        mesh = client.wait(mesh_id, label="mesh")
        client.download(mesh["output"]["thumbnail_url"], output / "mesh-thumbnail.png")
        with creating(checkpoint, state, "texture"):
            texture_id = client.create(
                "retexture",
                {
                    "input_task_id": mesh_id,
                    "texture_model": "meshy-7",
                    "texture_prompt": state["prompt"],
                    "enable_pbr": True,
                    "target_formats": ["glb"],
                },
            )
        state.update(texture_task_id=texture_id, creating=None)
        save_state(checkpoint, state)
    task = client.wait(texture_id, label="texture")
    client.download(task["output"]["model_urls"]["glb"], output / "textured-prop.glb")
    client.download(task["output"]["thumbnail_url"], output / "textured-prop-thumbnail.png")
    credits = (
        f"{mesh['consumed_credits'] + task['consumed_credits']} credits total"
        if mesh is not None
        else f"{task['consumed_credits']} texture credits; mesh stage excluded"
    )
    print(f"Done: {output / 'textured-prop.glb'}  ({credits})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--resume", action="store_true", help="Continue output/run.json without repeating recorded tasks")
    parser.add_argument("prompt", nargs="?", help="Description of one object, in quotes")
    args = parser.parse_args()
    run(args.prompt, args.resume)
