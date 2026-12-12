#!/usr/bin/env python3
"""Self-check for data/guias.json schema, step numbering, routes, and data-guia IDs."""

import json
from pathlib import Path

ALLOWED_ACTIONS = {"clic", "escribir", "elegir", "subir"}
ALLOWED_ROUTES = {
    "/",
    "/login",
    "/registro",
    "/tarjetas/solicitar",
    "/creditos/solicitar",
    "/certificados",
}
REQUIRED_GUIDE_KEYS = {"producto", "nombre", "descripcion_simple", "requisitos", "costo", "pasos"}
REQUIRED_STEP_KEYS = {"n", "pagina", "elemento", "accion", "texto"}


def validate_guides(path: Path) -> int:
    guides = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(guides, list) and guides, "guias.json must be a non-empty list"

    seen_products: set[str] = set()
    for guide in guides:
        missing = REQUIRED_GUIDE_KEYS - guide.keys()
        assert not missing, f"Guide missing keys {missing}: {guide}"

        product = guide["producto"]
        assert isinstance(product, str) and product.strip(), "producto must be a non-empty string"
        assert product not in seen_products, f"Duplicate producto: {product}"
        seen_products.add(product)

        assert isinstance(guide["requisitos"], list) and guide["requisitos"], f"{product}: requisitos required"
        assert all(isinstance(r, str) and r.strip() for r in guide["requisitos"]), f"{product}: empty requisito"

        steps = guide["pasos"]
        assert isinstance(steps, list) and steps, f"{product}: pasos required"

        seen_elements: set[str] = set()
        for expected_n, step in enumerate(steps, start=1):
            step_missing = REQUIRED_STEP_KEYS - step.keys()
            assert not step_missing, f"{product} step {expected_n} missing keys {step_missing}"
            assert step["n"] == expected_n, f"{product}: expected step n={expected_n}, got {step['n']}"
            assert step["pagina"] in ALLOWED_ROUTES, f"{product}: unknown pagina {step['pagina']}"
            assert step["accion"] in ALLOWED_ACTIONS, f"{product}: invalid accion {step['accion']}"
            assert isinstance(step["texto"], str) and step["texto"].strip(), f"{product} step {expected_n}: empty texto"

            element = step["elemento"]
            assert isinstance(element, str) and element.strip(), f"{product} step {expected_n}: empty elemento"
            assert element not in seen_elements, f"{product}: duplicate elemento {element}"
            seen_elements.add(element)

    return len(guides)


if __name__ == "__main__":
    guides_path = Path(__file__).with_name("guias.json")
    count = validate_guides(guides_path)
    print(f"OK: validated {count} guides in {guides_path.name}")
