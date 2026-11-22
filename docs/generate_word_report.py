import os
import docx
from docx.shared import Inches, Pt, RGBColor, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def create_element(name):
    return OxmlElement(name)

def set_cell_background(cell, fill_hex):
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f'</w:tcMar>'
    )
    tcPr.append(tcMar)

def set_table_borders(table, color="CBD5E1", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'<w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="none"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def build_word_report(output_path, diagrams_dir):
    doc = docx.Document()
    
    # --- Page Setup (A4, 20mm margins) ---
    section = doc.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.top_margin = Mm(22)
    section.bottom_margin = Mm(22)
    section.left_margin = Mm(20)
    section.right_margin = Mm(20)
    section.different_first_page_header_footer = True

    # Color definitions
    EMSI_BLUE = RGBColor(15, 45, 95)      # #0F2D5F
    ACCENT_BLUE = RGBColor(37, 99, 235)   # #2563EB
    DARK_TEXT = RGBColor(30, 41, 59)      # #1E293B
    MUTED_TEXT = RGBColor(100, 116, 139)  # #64748B
    CODE_COLOR = RGBColor(51, 65, 85)     # #334155
    WHITE = RGBColor(255, 255, 255)

    # Base font style
    style_normal = doc.styles['Normal']
    font = style_normal.font
    font.name = 'Calibri'
    font.size = Pt(11)
    font.color.rgb = DARK_TEXT

    # Setup Header / Footer for subsequent pages
    header = section.header
    hp = header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hrun1 = hp.add_run("PFA 5DSI — Simulateur IoT, Système Expert & IA             ")
    hrun1.font.name = 'Calibri'
    hrun1.font.size = Pt(8.5)
    hrun1.font.color.rgb = MUTED_TEXT
    hrun2 = hp.add_run("EMSI 2026–2027")
    hrun2.font.name = 'Calibri'
    hrun2.font.size = Pt(8.5)
    hrun2.font.bold = True
    hrun2.font.color.rgb = EMSI_BLUE

    footer = section.footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    frun1 = fp.add_run("Page ")
    frun1.font.name = 'Calibri'
    frun1.font.size = Pt(9)
    frun1.font.color.rgb = MUTED_TEXT
    
    fld1 = OxmlElement('w:fldSimple')
    fld1.set(qn('w:instr'), 'PAGE')
    fp._p.append(fld1)

    frun2 = fp.add_run(" / ")
    frun2.font.name = 'Calibri'
    frun2.font.size = Pt(9)
    frun2.font.color.rgb = MUTED_TEXT

    fld2 = OxmlElement('w:fldSimple')
    fld2.set(qn('w:instr'), 'NUMPAGES')
    fp._p.append(fld2)

    # =========================================================================
    # PAGE DE GARDE
    # =========================================================================
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run("ÉCOLE MAROCAINE DES SCIENCES DE L'INGÉNIEUR")
    run.font.name = 'Calibri'
    run.font.size = Pt(16)
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(20)
    run = p.add_run("DÉPARTEMENT DÉVELOPPEMENT DIGITAL ET SYSTÈMES D'INFORMATION (5DSI)")
    run.font.name = 'Calibri'
    run.font.size = Pt(11.5)
    run.font.bold = True
    run.font.color.rgb = ACCENT_BLUE

    # Thin decorative line
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(12)
    run = p.add_run("―" * 42)
    run.font.color.rgb = ACCENT_BLUE
    run.font.size = Pt(14)
    run.font.bold = True

    # PFA Banner
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run("RAPPORT DE PROJET DE FIN D'ANNÉE (PFA)")
    run.font.name = 'Calibri'
    run.font.size = Pt(15)
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(24)
    run = p.add_run("Dossier de Spécification, Conception et Architecture Logicielle")
    run.font.name = 'Calibri'
    run.font.size = Pt(11)
    run.font.italic = True
    run.font.color.rgb = MUTED_TEXT

    # Main Project Box (Table)
    box_table = doc.add_table(rows=1, cols=1)
    box_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    box_table.autofit = False
    box_table.columns[0].width = Inches(6.5)
    
    cell = box_table.cell(0, 0)
    set_cell_background(cell, "F1F5F9")
    set_cell_margins(cell, top=260, bottom=260, left=300, right=300)
    
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:top w:val="none"/>'
        f'<w:left w:val="single" w:sz="24" w:space="0" w:color="0F2D5F"/>'
        f'<w:bottom w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)

    cp = cell.paragraphs[0]
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_before = Pt(4)
    cp.paragraph_format.space_after = Pt(8)
    run = cp.add_run("Conception et Réalisation d'un Simulateur IoT Interactif pour Maison Intelligente")
    run.font.name = 'Calibri'
    run.font.size = Pt(17)
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE

    cp2 = cell.add_paragraph()
    cp2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp2.paragraph_format.space_before = Pt(0)
    cp2.paragraph_format.space_after = Pt(4)
    run = cp2.add_run("Maquette virtuelle 2D, système expert d'aide à la décision, prédiction IA (XGBoost) et alertes automatisées")
    run.font.name = 'Calibri'
    run.font.size = Pt(11)
    run.font.italic = True
    run.font.color.rgb = CODE_COLOR

    # Domaine
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(30)
    p.paragraph_format.space_after = Pt(50)
    run = p.add_run("Domaine : ")
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE
    run = p.add_run("Internet des Objets (IoT) — Simulation Logicielle, Intelligence Artificielle & Sécurité Domotique")
    run.font.color.rgb = DARK_TEXT

    # Authors Table
    auth_table = doc.add_table(rows=1, cols=2)
    auth_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    auth_table.autofit = False
    auth_table.columns[0].width = Inches(3.4)
    auth_table.columns[1].width = Inches(3.1)

    c0 = auth_table.cell(0, 0)
    c1 = auth_table.cell(0, 1)

    p0 = c0.paragraphs[0]
    p0.paragraph_format.space_after = Pt(2)
    run = p0.add_run("Réalisé par :")
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE
    run.font.size = Pt(11)

    p0b = c0.add_paragraph()
    p0b.paragraph_format.space_after = Pt(0)
    run = p0b.add_run("• Elyasse EL HATTAB ELIBRAHIMI\n• Abderrahmane MEZIANI")
    run.font.size = Pt(10.5)

    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p1.paragraph_format.space_after = Pt(2)
    run = p1.add_run("Année universitaire :")
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE
    run.font.size = Pt(11)

    p1b = c1.add_paragraph()
    p1b.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p1b.paragraph_format.space_after = Pt(0)
    run = p1b.add_run("2026 – 2027")
    run.font.size = Pt(10.5)

    # Page break after cover
    doc.add_page_break()

    # =========================================================================
    # TABLE DES MATIÈRES
    # =========================================================================
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(12)
    run = p.add_run("Table des Matières")
    run.font.name = 'Calibri'
    run.font.size = Pt(18)
    run.font.bold = True
    run.font.color.rgb = EMSI_BLUE

    toc_items = [
        ("Chapitre 1 : Introduction et Cadrage du Projet", 0, True),
        ("1.1 Contexte Général", 1, False),
        ("1.2 Présentation du Projet", 1, False),
        ("1.3 Problématique", 1, False),
        ("1.4 Objectifs du Projet", 1, False),
        ("1.4.1 Objectifs Fonctionnels", 2, False),
        ("1.4.2 Objectifs Techniques", 2, False),
        ("Chapitre 2 : Analyse, Spécification et Conception", 0, True),
        ("2.1 Étude de l'Existant", 1, False),
        ("2.2 Besoins Fonctionnels et Non Fonctionnels", 1, False),
        ("2.2.1 Besoins Fonctionnels", 2, False),
        ("2.2.2 Besoins Non Fonctionnels", 2, False),
        ("2.3 Conception Détaillée (Diagrammes UML & Activités)", 1, False),
        ("2.3.1 Diagramme des Cas d'Utilisation (Use Case)", 2, False),
        ("2.3.2 Diagramme de Classes", 2, False),
        ("2.3.3 Diagrammes de Séquence", 2, False),
        ("2.3.4 Diagrammes d'Activités", 2, False),
        ("2.4 Architecture de l'Application", 1, False),
        ("2.4.1 Architecture Globale à 4 Couches", 2, False),
        ("2.4.2 Pipeline de Télémétrie, Inférence IA et Notification", 2, False),
    ]

    for title, level, is_chap in toc_items:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(4 if is_chap else 1)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.left_indent = Inches(0.25 * level)
        run = p.add_run(title)
        run.font.name = 'Calibri'
        run.font.size = Pt(11 if is_chap else 10)
        run.font.bold = is_chap
        run.font.color.rgb = EMSI_BLUE if is_chap else (ACCENT_BLUE if level == 1 else DARK_TEXT)

    doc.add_page_break()

    # =========================================================================
    # HELPERS FOR HEADINGS & CONTENT
    # =========================================================================
    def add_chapter(title):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(8)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(title)
        run.font.name = 'Calibri'
        run.font.size = Pt(17)
        run.font.bold = True
        run.font.color.rgb = EMSI_BLUE

        # Bottom accent line
        p_line = doc.add_paragraph()
        p_line.paragraph_format.space_before = Pt(0)
        p_line.paragraph_format.space_after = Pt(12)
        run_l = p_line.add_run("―" * 48)
        run_l.font.color.rgb = ACCENT_BLUE
        run_l.font.size = Pt(10)
        run_l.font.bold = True

    def add_section(title):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(title)
        run.font.name = 'Calibri'
        run.font.size = Pt(13)
        run.font.bold = True
        run.font.color.rgb = EMSI_BLUE

    def add_subsection(title):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(title)
        run.font.name = 'Calibri'
        run.font.size = Pt(11.5)
        run.font.bold = True
        run.font.color.rgb = ACCENT_BLUE

    def add_body(text, bold_prefix="", italic=False):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.line_spacing = 1.15
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        if bold_prefix:
            r_pre = p.add_run(bold_prefix)
            r_pre.font.bold = True
            r_pre.font.color.rgb = EMSI_BLUE
        r = p.add_run(text)
        r.font.italic = italic
        r.font.color.rgb = DARK_TEXT
        return p

    def add_bullet(text, bold_prefix=""):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.left_indent = Inches(0.25)
        p.paragraph_format.line_spacing = 1.15
        r_bullet = p.add_run("• ")
        r_bullet.font.bold = True
        r_bullet.font.color.rgb = ACCENT_BLUE
        if bold_prefix:
            r_pre = p.add_run(bold_prefix)
            r_pre.font.bold = True
            r_pre.font.color.rgb = DARK_TEXT
        r = p.add_run(text)
        r.font.color.rgb = DARK_TEXT

    def add_image_with_caption(img_path, caption, width=Inches(6.2)):
        if os.path.exists(img_path):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.keep_with_next = True
            run = p.add_run()
            run.add_picture(img_path, width=width)

            # Caption
            p_cap = doc.add_paragraph()
            p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_cap.paragraph_format.space_before = Pt(0)
            p_cap.paragraph_format.space_after = Pt(10)
            p_cap.paragraph_format.keep_with_next = True
            r_cap = p_cap.add_run(caption)
            r_cap.font.name = 'Calibri'
            r_cap.font.size = Pt(9.5)
            r_cap.font.italic = True
            r_cap.font.color.rgb = MUTED_TEXT

    def add_mermaid_box(code_text):
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        tbl.autofit = False
        tbl.columns[0].width = Inches(6.5)
        c = tbl.cell(0, 0)
        set_cell_background(c, "F8FAFC")
        set_cell_margins(c, top=120, bottom=120, left=180, right=180)
        tcPr = c._tc.get_or_add_tcPr()
        borders = parse_xml(
            f'<w:tcBorders {nsdecls("w")}>'
            f'<w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            f'<w:left w:val="single" w:sz="12" w:space="0" w:color="2563EB"/>'
            f'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            f'<w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            f'</w:tcBorders>'
        )
        tcPr.append(borders)
        cp = c.paragraphs[0]
        cp.paragraph_format.space_after = Pt(2)
        r_title = cp.add_run("Code source Mermaid équivalent (modifiable sur mermaid.live) :\n")
        r_title.font.size = Pt(8.5)
        r_title.font.bold = True
        r_title.font.color.rgb = ACCENT_BLUE

        r_code = cp.add_run(code_text.strip())
        r_code.font.name = 'Consolas'
        r_code.font.size = Pt(8)
        r_code.font.color.rgb = CODE_COLOR
        
        # Spacer after table
        p_sp = doc.add_paragraph()
        p_sp.paragraph_format.space_before = Pt(0)
        p_sp.paragraph_format.space_after = Pt(8)

    # =========================================================================
    # CHAPITRE 1 : INTRODUCTION & CADRAGE DU PROJET
    # =========================================================================
    add_chapter("Chapitre 1 : Introduction et Cadrage du Projet")

    add_section("1.1 Contexte Général")
    add_body(
        "L'habitat moderne connaît une mutation technologique profonde sous l'impulsion de l'Internet des Objets (IoT), "
        "de l'informatique ubiquitaire et de l'automatisation résidentielle. Aujourd'hui, les bâtiments intègrent un réseau dense "
        "d'équipements interconnectés : capteurs environnementaux (température, humidité relative), détecteurs de gaz nocifs "
        "(Composés Organiques Volatils Totaux — TVOC, dioxyde de carbone équivalent — eCO2, hydrogène moléculaire — Raw H2), "
        "détecteurs de fumée optiques et capteurs de présence humaine (PIR)."
    )
    add_body("Dans ce contexte, la sécurité domestique et l'aide à la décision prédictive soulèvent des enjeux majeurs d'ingénierie :")
    add_bullet(
        "Les accidents liés aux départs d'incendie ou aux fuites de gaz toxiques et inflammables exigent une détection précoce, "
        "une évaluation automatique des risques et une réaction automatisée immédiate afin de protéger les occupants et les infrastructures.",
        "1. Prévention des sinistres domestiques : "
    )
    add_bullet(
        "Concevoir, calibrer et valider des algorithmes de sécurité sur une habitation réelle s'avère complexe, coûteux et dangereux "
        "(impossibilité matérielle de déclencher un incendie réel ou une fuite de gaz toxique en environnement académique).",
        "2. Limites des expérimentations sur installations physiques : "
    )
    add_bullet(
        "Avant tout déploiement matériel réel, le recours à un simulateur logiciel interactif couplé à un modèle d'Intelligence Artificielle (XGBoost) "
        "et à un système expert déterministe permet de modéliser fidèlement l'environnement, de prédire le risque en amont, de piloter les actionneurs "
        "de sécurité, de consigner les alertes en base de données et de notifier immédiatement les gestionnaires par email.",
        "3. Apport de la simulation logicielle, de l'IA et des Systèmes Experts : "
    )

    add_section("1.2 Présentation du Projet")
    add_body(
        "Le projet AURA (Smart Home Interactive Simulator) consiste en la conception et la réalisation d'une plateforme logicielle complète "
        "dédiée à la simulation, la surveillance temps réel, l'inférence prédictive par Machine Learning et l'aide à la décision pour une maison "
        "intelligente multizone (Cuisine, Salon, Chambre, Sas d'entrée)."
    )
    add_body("La plateforme AURA est articulée autour de 4 blocs fonctionnels complémentaires :")
    add_bullet(
        "Mode Manuel (Sandbox) permettant la manipulation libre des grandeurs physiques par curseurs interactifs et déclenchement de scénarios "
        "d'urgence prédéfinis (Normal, Surchauffe, Fuite de Gaz, Incendie). Mode Historique (Replayer CSV) assurant le rejeu cadencé d'un jeu de "
        "données réel de 62 630 relevés (smoke_detection_iot.csv) avec contrôles Play/Pause, réglage de vitesse et saut temporel vers l'incendie (Row 3170).",
        "1. Sources de Données & Simulation : "
    )
    add_bullet(
        "Système Expert à base de règles de sûreté déterministes et modèle d'Intelligence Artificielle (XGBoost) entraîné sur les 62 630 mesures réelles, "
        "calculant à chaque trame une probabilité prédictive de risque d'incendie (scoreRisqueIA en %).",
        "2. Cœur Intelligent (Serveur FastAPI) : "
    )
    add_bullet(
        "Base de Données relationnelle PostgreSQL 16 (via SQLAlchemy) pour l'historisation persistante des alertes, et service de messagerie SMTP (Mailpit) "
        "pour l'envoi d'emails d'urgence au gestionnaire de sécurité.",
        "3. Stockage & Alertes : "
    )
    add_bullet(
        "Plan architectural 2D multizone avec animations vectorielles en direct (flammes de combustion, nappes de gaz toxique, rotation d'hélice d'extraction, "
        "climatisation, sas de secours), jauge dynamique de risque IA, graphiques télémétriques temps réel et synthétiseur sonore Web Audio API.",
        "4. Interface Utilisateur Interactive (React 19 & TypeScript) : "
    )

    add_section("1.3 Problématique")
    add_body("La conception d'une plateforme logicielle de simulation domotique orientée sécurité soulève plusieurs défis majeurs :")
    add_bullet("Comment valider et éprouver des règles de sécurité domotique face à des scénarios d'urgence sans recourir à des installations matérielles destructives ou onéreuses ?")
    add_bullet("Comment combiner la flexibilité d'une simulation manuelle (Sandbox) et la rigueur d'un banc d'essai sur données réelles (Replayer CSV 62k) tout en évitant toute collision de données ?")
    add_bullet("Comment enrichir l'évaluation classique par seuils grâce à l'Intelligence Artificielle, afin d'obtenir un score prédictif fiable de probabilité de sinistre avant le déclenchement effectif des seuils d'alarme ?")
    add_bullet("Comment assurer une chaîne complète d'action post-détection, incluant l'actionnement immédiat des équipements de secours virtuels, la persistance des preuves d'audit en base de données relationnelle et la notification par messagerie ?")

    add_section("1.4 Objectifs du Projet")
    add_subsection("1.4.1 Objectifs Fonctionnels")
    add_bullet("Prise en charge des variables d'ambiance clés : Température (°C), Humidité (%), Gaz TVOC (ppb), eCO2 (ppm), Hydrogène brut (Raw H2) et Détection de présence (PIR).", "Modélisation multi-capteurs : ")
    add_bullet("Déclenchement automatique de la climatisation dès que T > 28°C.", "Règle de Confort Thermique : ")
    add_bullet("Fermeture immédiate de l'électrovanne de gaz et démarrage de l'extracteur d'air mécanique dès que TVOC > 300 ppb ou eCO2 > 1000 ppm.", "Règle d'Alerte Gaz / Pollution : ")
    add_bullet("Déclenchement de la sirène d'alarme générale, déverrouillage de sécurité du sas d'évacuation et coupure de la vanne lorsque Fire Alarm == 1 ou T > 50°C.", "Règle d'Urgence Incendie : ")
    add_bullet("Intégration d'un modèle XGBoost sérialisé (model_xgb.json) délivrant une précision d'apprentissage de 99.92% et calculant le score de risque à chaque cycle.", "Inférence IA prédictive : ")
    add_bullet("Enregistrement systématique des alertes critiques dans PostgreSQL et transmission d'emails d'urgence via SMTP vers Mailpit.", "Persistance & Notification automatique : ")

    # Table of Expert Rules
    p_tb_t = doc.add_paragraph()
    p_tb_t.paragraph_format.space_before = Pt(8)
    p_tb_t.paragraph_format.space_after = Pt(4)
    r_tb = p_tb_t.add_run("Tableau 1.1 : Matrice de Décision et Règles d'Actionnement du Système Expert")
    r_tb.font.bold = True
    r_tb.font.color.rgb = EMSI_BLUE

    rules_table = doc.add_table(rows=5, cols=4)
    rules_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    rules_table.autofit = False
    col_w = [Inches(1.2), Inches(2.1), Inches(1.4), Inches(2.0)]
    for row in rules_table.rows:
        for idx, width in enumerate(col_w):
            row.cells[idx].width = width

    set_table_borders(rules_table)

    headers = ["Règle", "Condition Déclenchante", "Statut Système", "Actions Immédiates d'Urgence"]
    for i, h in enumerate(headers):
        c = rules_table.cell(0, i)
        set_cell_background(c, "0F2D5F")
        set_cell_margins(c, 100, 100, 120, 120)
        p = c.paragraphs[0]
        run = p.add_run(h)
        run.font.bold = True
        run.font.color.rgb = WHITE
        run.font.size = Pt(9.5)

    rules_data = [
        ("RULE_01", "Température > 28°C", "OVERHEAT", "Activation Climatisation Salon"),
        ("RULE_02", "TVOC > 300 ppb OU eCO2 > 1000 ppm", "GAS_LEAK", "Fermeture Vanne Gaz + Extracteur ON (3200 RPM)"),
        ("RULE_03", "Fire Alarm == 1 OU Temp > 50°C", "FIRE_EMERGENCY", "Sirène 115 dB + Déverrouillage Sas + Coupure Gaz"),
        ("RULE_NORMAL", "Conditions nominales", "NORMAL", "Surveillance passive continue"),
    ]

    for row_idx, data in enumerate(rules_data, start=1):
        bg = "F8FAFC" if row_idx % 2 == 1 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = rules_table.cell(row_idx, col_idx)
            set_cell_background(c, bg)
            set_cell_margins(c, 80, 80, 120, 120)
            p = c.paragraphs[0]
            run = p.add_run(text)
            run.font.size = Pt(9)
            if col_idx == 0:
                run.font.bold = True

    add_subsection("1.4.2 Objectifs Techniques")
    add_bullet("Utilisation de WebSockets assurant une latence de diffusion télémétrique inférieure à 50 ms.", "Communication temps réel bidirectionnelle : ")
    add_bullet("Déploiement standardisé et reproductible des services d'infrastructure (PostgreSQL 16 et Mailpit) via docker-compose.yml.", "Conteneurisation Docker : ")
    add_bullet("Séparation stricte entre les couches de simulation, d'inférence décisionnelle/IA, de stockage et d'interface graphique.", "Découplage architectural : ")

    # =========================================================================
    # CHAPITRE 2 : ANALYSE, SPÉCIFICATION & CONCEPTION
    # =========================================================================
    doc.add_page_break()
    add_chapter("Chapitre 2 : Analyse, Spécification et Conception")

    add_section("2.1 Étude de l'Existant")
    add_body("Une analyse comparative des solutions existantes dans le domaine de la simulation IoT et de la domotique a permis de positionner notre approche :")

    # Table Comparatif Existant
    p_tb_e = doc.add_paragraph()
    p_tb_e.paragraph_format.space_before = Pt(6)
    p_tb_e.paragraph_format.space_after = Pt(4)
    r_te = p_tb_e.add_run("Tableau 2.1 : Étude comparative des solutions existantes")
    r_te.font.bold = True
    r_te.font.color.rgb = EMSI_BLUE

    comp_table = doc.add_table(rows=5, cols=3)
    comp_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    comp_table.autofit = False
    c_w = [Inches(1.8), Inches(2.4), Inches(2.5)]
    for row in comp_table.rows:
        for idx, width in enumerate(c_w):
            row.cells[idx].width = width

    set_table_borders(comp_table)

    c_headers = ["Solution", "Points Forts", "Limites par rapport au besoin"]
    for i, h in enumerate(c_headers):
        c = comp_table.cell(0, i)
        set_cell_background(c, "0F2D5F")
        set_cell_margins(c, 100, 100, 120, 120)
        p = c.paragraphs[0]
        run = p.add_run(h)
        run.font.bold = True
        run.font.color.rgb = WHITE
        run.font.size = Pt(9.5)

    comp_data = [
        ("Home Assistant / openHAB",
         "• Écosystème domotique mature.\n• Nombreux pilotes pour matériel réel.",
         "• Inadapté à la simulation virtuelle d'incidents destructifs.\n• Pas de rejeu intégré de séries temporelles CSV volumineuses."),
        ("Cisco Packet Tracer / Cooja",
         "• Simulation avancée des protocoles réseau (Zigbee, MQTT, 6LoWPAN).",
         "• Approche abstraite réseau sans représentation spatiale de l'habitat.\n• Pas de couplage avec un modèle de Machine Learning."),
        ("Plateformes Cloud (Azure / AWS IoT)",
         "• Forte scalabilité industrielle.\n• Services analytiques hébergés.",
         "• Coût récurrent important.\n• Dépendance au réseau externe incompatible avec une exécution locale autonome."),
        ("Notre Solution : AURA Simulator",
         "• 100% autonome et léger (FastAPI + React 19).\n• Couplage Système Expert + Modèle XGBoost (99.9% précision).\n• Maquette 2D interactive réactive + Replayer 62k relevés.\n• Persistance PostgreSQL & alertes SMTP Mailpit.",
         "• Périmètre focalisé sur la simulation logicielle multizone (sans interfaces physiques directes dans cette version).")
    ]

    for row_idx, data in enumerate(comp_data, start=1):
        bg = "EFF6FF" if row_idx == 4 else ("F8FAFC" if row_idx % 2 == 1 else "FFFFFF")
        for col_idx, text in enumerate(data):
            c = comp_table.cell(row_idx, col_idx)
            set_cell_background(c, bg)
            set_cell_margins(c, 80, 80, 120, 120)
            p = c.paragraphs[0]
            run = p.add_run(text)
            run.font.size = Pt(9)
            if row_idx == 4:
                run.font.bold = (col_idx == 0)
                if col_idx == 0:
                    run.font.color.rgb = EMSI_BLUE

    add_section("2.2 Besoins Fonctionnels et Non Fonctionnels")
    add_subsection("2.2.1 Besoins Fonctionnels")
    add_bullet("Visualiser en direct les indicateurs de chaque zone (Cuisine, Salon, Couloir, Sas) et l'état dynamique des actionneurs virtuels.", "1. Visualiser le plan 2D et l'état des pièces : ")
    add_bullet("Injecter manuellement des valeurs personnalisées ou tester des scénarios d'urgence prédéfinis.", "2. Tester des scénarios d'incidents (Mode Manuel) : ")
    add_bullet("Parcourir les 62 630 mesures réelles avec commandes de lecture, réglage de cadence et téléportation temporelle vers l'incendie (Row 3170).", "3. Rejouer les données réelles (Mode Historique) : ")
    add_bullet("Visualiser en continu la jauge de risque calculée en temps réel par le modèle supervisé XGBoost.", "4. Consulter la prédiction de risque (Intelligence Artificielle) : ")
    add_bullet("Accéder aux alertes sauvegardées dans PostgreSQL et inspecter les emails d'urgence reçus dans l'interface Mailpit.", "5. Consulter l'historique des alertes et les emails reçus : ")

    add_subsection("2.2.2 Besoins Non Fonctionnels")
    add_bullet("Délai d'évaluation décisionnelle et de rafraîchissement visuel inférieur à 50 ms.", "Performance temps réel : ")
    add_bullet("En cas d'indisponibilité momentanée du serveur PostgreSQL ou du service Mailpit, le cœur de simulation continue son exécution en mode autonome sans interruption.", "Résilience et Tolérance aux Pannes : ")
    add_bullet("L'activation du Mode Manuel applique un verrouillage anti-collision sur les trames du Mode Historique afin de préserver l'intégrité des manipulations de l'opérateur.", "Cohérence et Isolation des Données : ")
    add_bullet("Code couleur immédiat (Vert = Situation normale, Ambre = Avertissement / Surchauffe, Rouge clignotant = Urgence critique).", "Ergonomie Visuelle : ")

    # =========================================================================
    # 2.3 CONCEPTION DÉTAILLÉE (7 DIAGRAMMES)
    # =========================================================================
    add_section("2.3 Conception Détaillée (Diagrammes UML & Activités)")

    # 1. USE CASE
    add_subsection("2.3.1 Diagramme des Cas d'Utilisation (Use Case)")
    add_body(
        "Le système repose sur un acteur humain unique : l'Utilisateur (Gestionnaire de Sécurité). Les fonctionnalités d'analyse "
        "des mesures par les règles et l'IA, ainsi que l'activation des équipements de secours, la sauvegarde en base et l'alerte par email "
        "sont des inclusions automatiques du système."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "useCase.png"),
        "Figure 2.1 : Diagramme des cas d'utilisation du simulateur AURA"
    )
    add_mermaid_box(
"""flowchart TD
    User(["👤 Utilisateur\\n(Gestionnaire)"]):::actorClass

    subgraph System[" Système AURA — Simulateur de Maison Intelligente "]
        UC1(["Visualiser le plan 2D\\net l'état des pièces"])
        UC2(["Tester des scénarios d'incidents\\n(Mode Manuel)"])
        UC3(["Rejouer les données réelles\\n(Mode Historique)"])
        UC4(["Consulter la prédiction de risque\\n(Intelligence Artificielle)"])
        UC5(["Consulter l'historique des alertes\\net les emails reçus"])
        UC6(["Analyser les mesures et\\névaluer le risque (Règles + IA)"])
        UC7(["Activer les équipements de secours,\\nsauvegarder et alerter par email"])
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5

    UC2 -.->|«include»| UC6
    UC3 -.->|«include»| UC6
    UC6 -.->|«include»| UC7"""
    )

    # 2. CLASSE
    add_subsection("2.3.2 Diagramme de Classes")
    add_body(
        "Le diagramme de classes modélise l'architecture orientée objet du système : la structure spatiale de la maison, les mesures capteurs, "
        "le système expert qui sollicite le modèle d'IA (XGBoost) pour évaluer la situation, produire l'alerte, commander les équipements de secours "
        "et déclencher le service de messagerie."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "classe.png"),
        "Figure 2.2 : Diagramme de classes de l'application de simulation"
    )
    add_mermaid_box(
"""classDiagram
    class Maison {
        +nom : String
        +etatGlobal : String
        +evaluerEtatGlobal() : String
    }

    class Piece {
        +nom : String
        +etatActuel : String
        +changerEtat(etat : String) : void
    }

    class MesureCapteur {
        +temperature : float
        +humidite : float
        +niveauGaz : float
        +niveauCO2 : float
        +presenceFumee : bool
    }

    class SystemeExpert {
        +seuilTemperature : float
        +seuilGaz : float
        +seuilIncendie : float
        +analyserSituation(m : MesureCapteur) : Alerte
    }

    class ModelePredictionIA {
        +nomAlgorithme : String
        +precision : float
        +calculerProbabiliteRisque(m : MesureCapteur) : float
    }

    class Alerte {
        +dateHeure : DateTime
        +typeDanger : String
        +scoreRisqueIA : float
        +actionDeclenchee : String
        +message : String
    }

    class EquipementSecours {
        +nom : String
        +type : String
        +estActive : bool
        +activer() : void
        +desactiver() : void
    }

    class ServiceEmail {
        +destinataire : String
        +envoyerEmailUrgence(a : Alerte) : void
    }

    Maison "1" *-- "1..*" Piece : contient
    Piece "1" o-- "0..*" MesureCapteur : enregistre
    Piece "1" -- "1..*" EquipementSecours : possède
    SystemeExpert ..> MesureCapteur : analyse
    SystemeExpert --> ModelePredictionIA : consulte
    SystemeExpert --> Alerte : génère
    SystemeExpert ..> ServiceEmail : déclenche
    Alerte --> EquipementSecours : commande"""
    )

    # 3. SÉQUENCE 1 & 2
    add_subsection("2.3.3 Diagrammes de Séquence")
    add_body("Scénario 1 : Simulation interactive en Mode Manuel (Fuite de Gaz)", bold_prefix="• ")
    add_body(
        "Ce diagramme détaille la cinématique complète lors du déclenchement manuel d'une fuite de gaz : l'interface transmet les grandeurs au "
        "système expert, qui évalue les règles et calcule le score IA. L'interface enregistre ensuite l'alerte dans PostgreSQL, expédie l'email "
        "d'urgence via Mailpit, active les actionneurs virtuels et actualise le plan 2D."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "sequence_1.png"),
        "Figure 2.3 : Diagramme de séquence : simulation manuelle avec persistance DB et notification Email"
    )
    add_mermaid_box(
"""sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur
    participant UI as 🖥️ Plan 2D Maison<br/>(Interface)
    participant Expert as 🧠 Système Expert<br/>& IA (XGBoost)
    participant DB as 🗄️ Base de Données<br/>(Historique)
    participant Mail as ✉️ Messagerie<br/>(Email)

    User->>UI: 1 Déclenche un scénario (ex: Fuite de Gaz)
    activate UI
    UI->>Expert: 2 Envoie les valeurs des capteurs
    activate Expert
    Expert->>Expert: 3 Vérifie les règles + Calcule le risque IA (%)
    Expert-->>UI: 4 Décision : Danger Gaz + Score IA (98%)
    deactivate Expert
    UI->>DB: 5 Enregistre l'alerte dans l'historique
    UI->>Mail: 6 Envoie un email d'urgence au gestionnaire
    UI->>UI: 7 Ferme la vanne de gaz et active la ventilation
    UI-->>User: 8 Affiche l'alerte visuelle et sonore sur le plan 2D
    deactivate UI"""
    )

    add_body("Scénario 2 : Rejeu temporel CSV et saut direct vers un départ d'incendie", bold_prefix="• ")
    add_body(
        "Ce diagramme illustre la téléportation temporelle vers la séquence critique du jeu de données (Row 3170) et la boucle d'exécution "
        "continue assurée par le lecteur de données et le système expert avec mise à jour temps réel de l'affichage."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "sequence_2.png"),
        "Figure 2.4 : Diagramme de séquence : rejeu de données historiques et saut vers l'incendie"
    )
    add_mermaid_box(
"""sequenceDiagram
    autonumber
    actor User as 👤 Utilisateur
    participant UI as 🖥️ Plan 2D Maison<br/>(Interface)
    participant CSV as ⏱️ Lecteur de Données<br/>(Fichier CSV)
    participant Expert as 🧠 Système Expert<br/>& IA (XGBoost)

    User->>UI: 1 Clique sur "Aller à l'événement Incendie"
    activate UI
    UI->>CSV: 2 Positionne la lecture sur la séquence critique
    activate CSV

    loop Lecture continue des relevés
        CSV->>CSV: 3 Lit les mesures (Température, Gaz, Fumée)
        CSV->>Expert: 4 Transmet les mesures pour analyse
        activate Expert
        Expert-->>CSV: 5 Retourne l'état d'alerte + Risque IA (%)
        deactivate Expert
        CSV-->>UI: 6 Met à jour l'état de la maison en direct
        UI->>UI: 7 Déclenche l'alarme, les flammes et évacue
        UI-->>User: 8 Affiche les courbes et l'alerte incendie
    end
    deactivate CSV
    deactivate UI"""
    )

    # 4. ACTIVITÉS 1 & 2
    add_subsection("2.3.4 Diagrammes d'Activités")
    add_body("Activité 1 : Processus d'évaluation du Système Expert & IA", bold_prefix="• ")
    add_body(
        "Ce diagramme d'activités formalise le raisonnement décisionnel : calcul du pourcentage de risque par le modèle XGBoost, embranchements "
        "conditionnels sur les règles de sécurité (incendie, fuite de gaz, surchauffe), activation des équipements de secours, enregistrement "
        "de l'alerte en base de données PostgreSQL et émission de l'email d'alerte."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "activites_1.png"),
        "Figure 2.5 : Diagramme d'activités : processus d'évaluation du Système Expert et de l'IA",
        width=Inches(6.0)
    )
    add_mermaid_box(
"""flowchart TD
    Start([● Début]) --> Ingest["Réception des mesures des capteurs"]
    Ingest --> CalcIA["Calcul du pourcentage de risque par l'IA (XGBoost)"]

    CalcIA --> CheckFire{"Fumée détectée\\nOU Température > 50°C ?"}
    CheckFire -- Oui --> StFire["État = URGENCE INCENDIE"]
    StFire --> ActFire["Activer la sirène + Déverrouiller la porte de sortie"]

    CheckFire -- Non --> CheckGas{"Gaz TVOC > 300\\nOU CO2 > 1000 ?"}
    CheckGas -- Oui --> StGas["État = FUITE DE GAZ"]
    StGas --> ActGas["Fermer l'arrivée de gaz + Activer l'extracteur d'air"]

    CheckGas -- Non --> CheckHeat{"Température > 28°C ?"}
    CheckHeat -- Oui --> StHeat["État = SURCHAUFFE"]
    StHeat --> ActHeat["Activer la climatisation automatiquement"]

    CheckHeat -- Non --> StNorm["État = SITUATION NORMALE"]
    StNorm --> ActNorm["Aucune action de secours requise"]

    ActFire --> CheckCrit{"État critique détecté ?"}
    ActGas --> CheckCrit
    ActHeat --> CheckCrit
    ActNorm --> CheckCrit

    CheckCrit -- Oui --> SaveDB["Sauvegarder l'alerte dans la base de données"]
    SaveDB --> SendMail["Envoyer un email d'alerte au gestionnaire"]
    SendMail --> RefreshUI["Actualiser le plan 2D de la maison et les graphiques"]

    CheckCrit -- Non --> RefreshUI
    RefreshUI --> EndSuccess([◎ Fin])"""
    )

    add_body("Activité 2 : Parcours opérationnel de supervision de l'Utilisateur", bold_prefix="• ")
    add_body(
        "Ce diagramme illustre le cheminement complet de l'opérateur au sein de la plateforme : sélection entre le Mode Manuel et le Mode Données "
        "Historiques, observation des réactions dynamiques en direct, et consultation finale du bilan des alertes et des emails reçus."
    )
    add_image_with_caption(
        os.path.join(diagrams_dir, "activites_2.png"),
        "Figure 2.6 : Diagramme d'activités : parcours opérationnel de l'Utilisateur",
        width=Inches(6.0)
    )
    add_mermaid_box(
"""flowchart TD
    Start([● Début]) --> Open["Ouvrir l'application de supervision AURA"]
    Open --> ViewInitial["Visualiser l'état initial de la maison en 2D"]
    ViewInitial --> Choose{"Quel mode de simulation choisir ?"}

    %% Branche Mode Manuel
    Choose -- Mode Manuel --> Modify["Modifier les curseurs (Température, Gaz) ou lancer un incident"]
    Modify --> Observe["Observer la réaction automatique des équipements et le score IA"]
    Observe --> MoreManual{"Continuer les tests ?"}
    MoreManual -- Oui --> Modify
    MoreManual -- Non --> CheckSummary

    %% Branche Mode Données Historiques
    Choose -- Mode Données Historiques --> StartReplay["Démarrer la lecture automatique des relevés réels"]
    StartReplay --> Adjust["Ajuster la vitesse de lecture ou sauter vers un incident"]
    Adjust --> Track["Suivre l'évolution des courbes et des prédictions IA"]
    Track --> MoreReplay{"Continuer la lecture ?"}
    MoreReplay -- Oui --> Adjust
    MoreReplay -- Non --> CheckSummary

    %% Bilan des Alertes
    CheckSummary{"Consulter le bilan des alertes ?"}
    CheckSummary -- Oui --> VerifyAlerts["Vérifier l'historique sauvegardé et les emails d'alerte"]
    VerifyAlerts --> EndSuccess([◎ Fin])
    CheckSummary -- Non --> EndSuccess"""
    )

    # =========================================================================
    # 2.4 ARCHITECTURE DE L'APPLICATION
    # =========================================================================
    add_section("2.4 Architecture de l'Application")
    add_subsection("2.4.1 Architecture Globale à 4 Couches")
    add_body("La plateforme AURA adopte une architecture logicielle découplée structurée en 4 couches fonctionnelles :")
    add_bullet("Comprend le fichier de relevés réels IoT (smoke_detection_iot.csv de 62 630 mesures) et le simulateur manuel permettant l'injection de scénarios d'incidents.", "Couche 1 — Sources de Données : ")
    add_bullet("Héberge le Système Expert (règles de sécurité déterministes) interconnecté en temps réel avec le modèle d'Intelligence Artificielle (XGBoost).", "Couche 2 — Cœur Intelligent (Serveur FastAPI) : ")
    add_bullet("Intègre la base de données relationnelle PostgreSQL pour l'historisation des alertes et le service de messagerie Mailpit pour l'envoi asynchrone des emails d'urgence.", "Couche 3 — Stockage & Alertes : ")
    add_bullet("Présente le plan interactif 2D de la maison avec actionneurs virtuels animés et le tableau de bord télémétrique avec courbes et score IA.", "Couche 4 — Interface Utilisateur (React 19) : ")

    add_image_with_caption(
        os.path.join(diagrams_dir, "Architecture.png"),
        "Figure 2.7 : Architecture logicielle modulaire en 4 couches de la plateforme AURA"
    )
    add_mermaid_box(
"""graph TB
    subgraph Layer1["1. Sources de Données"]
        CSV["Fichier de Relevés Réels\\n(62 630 mesures)"]
        Sandbox["Simulateur Manuel\\n(Curseurs & Scénarios)"]
    end

    subgraph Layer2["2. Cœur Intelligent (Serveur)"]
        Expert["Système Expert\\n(Règles de Sécurité)"]
        AI["Intelligence Artificielle\\n(Prédiction XGBoost)"]
        Expert <-->|Évaluation du risque| AI
    end

    subgraph Layer3["3. Stockage & Alertes"]
        DB[("Base de Données\\n(Historique Alertes)")]
        Mail["Service Messagerie\\n(Emails d'Urgence)"]
    end

    subgraph Layer4["4. Interface Utilisateur"]
        Plan2D["Plan Interactif 2D\\n(Maison & Actionneurs)"]
        Dashboard["Tableau de Bord\\n(Courbes & Score IA)"]
    end

    CSV -->|Rejeu temporel| Expert
    Sandbox -->|Tests manuels| Expert

    Expert -->|Sauvegarde| DB
    Expert -.->|Notification email| Mail
    Expert -->|Mise à jour en direct| Plan2D
    Expert -->|Affichage temps réel| Dashboard"""
    )

    add_subsection("2.4.2 Pipeline de Télémétrie, Inférence IA et Notification")
    add_body("Le cycle de traitement d'une trame télémétrique suit un pipeline en 6 étapes assurant l'intégrité des flux et une latence inférieure à 50 ms :")

    # Formula Callout Box
    f_tbl = doc.add_table(rows=1, cols=1)
    f_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    f_tbl.autofit = False
    f_tbl.columns[0].width = Inches(6.5)
    fc = f_tbl.cell(0, 0)
    set_cell_background(fc, "EFF6FF")
    set_cell_margins(fc, 120, 120, 160, 160)
    tcPr = fc._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:top w:val="none"/>'
        f'<w:left w:val="single" w:sz="18" w:space="0" w:color="2563EB"/>'
        f'<w:bottom w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)
    fcp = fc.paragraphs[0]
    fcp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    frun_f = fcp.add_run("Source Capteur  ➔  Serveur FastAPI  ➔  Modèle XGBoost (Score IA %)  ➔  Règles  ➔  PostgreSQL / Mailpit  ➔  WebSocket (< 50 ms)  ➔  Maquette 2D")
    frun_f.font.bold = True
    frun_f.font.color.rgb = EMSI_BLUE
    frun_f.font.size = Pt(9.5)

    p_sp2 = doc.add_paragraph()
    p_sp2.paragraph_format.space_before = Pt(4)
    p_sp2.paragraph_format.space_after = Pt(6)

    add_bullet("Réception de la mesure sous le modèle typé Pydantic SensorTelemetry.", "1. Ingestion : ")
    add_bullet("Le modèle sérialisé calcule instantanément la probabilité de risque d'incendie (ai_risk_score en %).", "2. Évaluation IA (XGBoost) : ")
    add_bullet("Le système expert détermine l'état général de la maison (NORMAL, OVERHEAT, GAS_LEAK, FIRE_EMERGENCY) et l'action corrective correspondante.", "3. Inférence des Règles Métier : ")
    add_bullet("Le payload consolidé (mesures + décision + score IA) est diffusé sans délai à l'ensemble des clients connectés.", "4. Diffusion WebSocket Temps Réel : ")
    add_bullet("Si l'état est critique, l'alerte est consignée dans PostgreSQL et un email d'urgence au format HTML est expédié vers Mailpit par une tâche d'arrière-plan non bloquante.", "5. Persistance & Notification Asynchrone : ")
    add_bullet("La maquette vectorielle SVG/CSS s'anime immédiatement (allumage des flammes, nappe de gaz, rotation de l'extracteur, fermeture de la vanne et déclenchement de la sirène).", "6. Mise à Jour Visuelle 2D : ")

    # Save document
    doc.save(output_path)
    print(f"Document successfully created at: {output_path}")

if __name__ == "__main__":
    docs_dir = os.path.dirname(os.path.abspath(__file__))
    diagrams_dir = os.path.join(docs_dir, "diagrams")
    out_file = os.path.join(docs_dir, "RAPPORT_PFA_SMART_HOME_IOT.docx")
    build_word_report(out_file, diagrams_dir)
