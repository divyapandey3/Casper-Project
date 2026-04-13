import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from datetime import datetime, timedelta

wb = load_workbook(r'C:\Users\jatinarora\desktop\roadmap.xlsx')

# Remove old enhanced sheet if it exists
if "7. Enhanced Roadmap" in wb.sheetnames:
    del wb["7. Enhanced Roadmap"]

ws = wb.create_sheet("7. Enhanced Roadmap", 1)

# Colors
GREEN = "86BC25"
BLUE = "0076A8"
CYAN = "00A3E0"
DARK = "1D1D1B"
GRAY = "75787B"
AMBER = "E8A317"
ORANGE = "D97706"
WHITE = "FFFFFF"
LIGHT_BG = "F5F5F5"

dark_fill = PatternFill("solid", fgColor=DARK)
green_fill = PatternFill("solid", fgColor=GREEN)
white_fill = PatternFill("solid", fgColor=WHITE)
light_fill = PatternFill("solid", fgColor=LIGHT_BG)
today_fill = PatternFill("solid", fgColor="E8F5D4")
phase_fill = PatternFill("solid", fgColor="1A2A15")
header_fill = PatternFill("solid", fgColor="333333")
stat_fill = PatternFill("solid", fgColor="2A2A28")

header_font = Font(name="Arial", size=9, bold=True, color=WHITE)
agent_font = Font(name="Arial", size=9, bold=True, color=DARK)
date_font = Font(name="Arial", size=8, bold=True, color=WHITE)
phase_font = Font(name="Arial", size=9, bold=True, color=GREEN)
notes_font = Font(name="Arial", size=8, color=GRAY)

thin_border = Border(
    left=Side(style='thin', color='E6E6E6'),
    right=Side(style='thin', color='E6E6E6'),
    top=Side(style='thin', color='E6E6E6'),
    bottom=Side(style='thin', color='E6E6E6')
)

center_align = Alignment(horizontal='center', vertical='center')

# Column widths
ws.column_dimensions['A'].width = 38
ws.column_dimensions['B'].width = 16
ws.column_dimensions['C'].width = 8
ws.column_dimensions['D'].width = 6
ws.column_dimensions['E'].width = 6
ws.column_dimensions['F'].width = 6
ws.column_dimensions['G'].width = 30
for i in range(22):
    ws.column_dimensions[get_column_letter(8 + i)].width = 5.5

def fill_row(row_num, fill):
    for c in range(1, 30):
        ws.cell(row=row_num, column=c).fill = fill

# Row 1: Title
ws.merge_cells('A1:G1')
ws['A1'] = "CASPER \u2014 Agent Development Roadmap"
ws['A1'].font = Font(name="Arial", size=16, bold=True, color=WHITE)
ws['A1'].fill = dark_fill
ws['A1'].alignment = Alignment(vertical='center')
fill_row(1, dark_fill)
ws.row_dimensions[1].height = 36

# Row 2: Subtitle
ws.merge_cells('A2:G2')
ws['A2'] = "22-Week Timeline  |  28 AI Agents  |  SAP + Oracle + ServiceNow"
ws['A2'].font = Font(name="Arial", size=10, color="A0A0A0")
ws['A2'].fill = dark_fill
fill_row(2, dark_fill)
ws.row_dimensions[2].height = 22

# Row 3: Spacer
fill_row(3, dark_fill)
ws.row_dimensions[3].height = 6

# Row 4: Stats
stats = [("28", "Total Agents"), ("15", "Ready"), ("8", "Building"), ("5", "Ideation")]
col_pos = 1
for num, label in stats:
    ws.merge_cells(start_row=4, start_column=col_pos, end_row=4, end_column=col_pos+1)
    cell = ws.cell(row=4, column=col_pos)
    cell.value = f"  {num}  {label}"
    cell.font = Font(name="Arial", size=10, bold=True, color=GREEN)
    cell.fill = stat_fill
    cell.alignment = Alignment(horizontal='center', vertical='center')
    ws.cell(row=4, column=col_pos+1).fill = stat_fill
    col_pos += 2
for c in range(col_pos, 30):
    ws.cell(row=4, column=c).fill = dark_fill
ws.row_dimensions[4].height = 28

# Row 5: Spacer
fill_row(5, dark_fill)
ws.row_dimensions[5].height = 6

# Row 6: Column headers
headers = ["Agent Name", "Status", "Type", "SAP", "ORA", "SNOW", "Notes"]
for i, h in enumerate(headers):
    cell = ws.cell(row=6, column=i+1, value=h)
    cell.font = header_font
    cell.fill = header_fill
    cell.alignment = center_align if i > 0 else Alignment(vertical='center')
    cell.border = thin_border

start_date = datetime(2026, 3, 8)
today_week = 5
for w in range(22):
    col = 8 + w
    d = start_date + timedelta(weeks=w)
    cell = ws.cell(row=6, column=col, value=d.strftime("%b %d"))
    cell.font = date_font
    cell.alignment = Alignment(horizontal='center', vertical='center', text_rotation=90)
    cell.fill = green_fill if w == today_week else header_fill
    cell.border = thin_border
ws.row_dimensions[6].height = 52

# Status color map
status_colors = {
    "Complete": GREEN,
    "Ready to Deploy": CYAN,
    "Build": BLUE,
    "Design": AMBER,
    "FS Creation": ORANGE,
    "SOP Creation": ORANGE,
    "Ideation": GRAY,
}

# Light bar colors (for weeks before milestone)
bar_light = {
    GREEN: "E8F0D8",
    CYAN: "D4EFFC",
    BLUE: "D4E5F0",
    AMBER: "FFF3D4",
    ORANGE: "FFF3D4",
    GRAY: "E8E8E8",
}

# Agent data: (name, status, type, sap, ora, snow, notes, week) or phase header
agents = [
    ("PHASE 1: FOUNDATION \u2014 ITSM & CORE AGENTS", None),
    ("New Incident Creation", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Smart Ticket Triaging", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Incident Router", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Incident Classifier", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Incident Analyzer", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Similar Incident Summarizer", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Incident Resolution Validator", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Incident Resolution Note Structuring", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Knowledge Article Generation", "Ready to Deploy", "Custom", "", "", "X", "", 0),
    ("Missing Pricing in SAP", "Ready to Deploy", "Custom", "X", "", "", "Working with CAT", 0),
    ("Batch Job Monitoring", "Ready to Deploy", "Custom", "X", "X", "", "Working with CAT", 0),
    ("RCA Identifier", "Complete", "Custom", "X", "X", "", "Root cause search", 0),
    ("MAS-KB Integration", "Complete", "Custom", "X", "X", "", "KB integration", 0),
    ("PHASE 2: PLATFORM \u2014 ORACLE & KPI", None),
    ("OOB Agents from Oracle", "Ready to Deploy", "Native", "", "X", "", "82+79+44 Agents", 2),
    ("Custom Oracle AI Studio Agents", "Ready to Deploy", "Native", "", "X", "", "19 Dev by Deloitte", 2),
    ("WalkMe Joule Action Bar", "Ideation", "Native", "X", "", "", "SAP Joule", 7),
    ("KPI Dashboard", "Build", "Custom", "X", "X", "", "", 8),
    ("PHASE 3: EXPANSION \u2014 SAP FUNCTIONAL", None),
    ("KPI Evaluator", "Build", "Custom", "X", "TBC", "", "", 10),
    ("SAP Middleware Error Handling", "Build", "Custom", "X", "", "", "", 12),
    ("Expense Entry for Separated User", "Build", "Custom", "X", "TBC", "", "Swift", 12),
    ("Data Recon Agent", "Design", "Custom", "X", "TBC", "", "", 14),
    ("SAP Joule Agents", "Ideation", "Native", "X", "", "", "24 Beta agents", 14),
    ("Customer & Supplier Onboarding", "Design", "Custom", "X", "TBC", "", "", 16),
    ("Document Posting Error", "FS Creation", "Custom", "X", "TBC", "", "", 16),
    ("PHASE 4: ADVANCED \u2014 PROCESS AUTOMATION", None),
    ("PGI Reversal Assist", "FS Creation", "Custom", "X", "TBC", "", "", 18),
    ("Realtime Order Status Visibility", "SOP Creation", "Custom", "X", "X", "", "", 20),
    ("Period End Close", "SOP Creation", "Custom", "X", "TBC", "", "", 20),
    ("Phantom Inventory Cleaner", "Ideation", "Custom", "X", "TBC", "", "", 21),
]

row = 7
for agent in agents:
    name = agent[0]

    # Phase header
    if agent[1] is None:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=29)
        cell = ws.cell(row=row, column=1, value=name)
        cell.font = phase_font
        cell.fill = phase_fill
        cell.alignment = Alignment(vertical='center')
        fill_row(row, phase_fill)
        ws.row_dimensions[row].height = 22
        row += 1
        continue

    _, status, typ, sap, ora, snow, notes, week = agent
    sc = status_colors.get(status, GRAY)

    # A: Agent name
    c = ws.cell(row=row, column=1, value=name)
    c.font = agent_font
    c.fill = white_fill
    c.alignment = Alignment(vertical='center')
    c.border = thin_border

    # B: Status
    c = ws.cell(row=row, column=2, value=status)
    c.font = Font(name="Arial", size=8, bold=True, color=sc)
    c.fill = white_fill
    c.alignment = center_align
    c.border = thin_border

    # C: Type
    c = ws.cell(row=row, column=3, value=typ)
    if typ == "Native":
        c.font = Font(name="Arial", size=8, bold=True, color="7C3AED")
        c.fill = PatternFill("solid", fgColor="F3E8FF")
    else:
        c.font = Font(name="Arial", size=8, color=GRAY)
        c.fill = white_fill
    c.alignment = center_align
    c.border = thin_border

    # D-F: Tech stack
    for ci, val in [(4, sap), (5, ora), (6, snow)]:
        c = ws.cell(row=row, column=ci, value=val)
        c.font = Font(name="Arial", size=8, bold=True, color=DARK if val == "X" else GRAY)
        c.fill = white_fill
        c.alignment = center_align
        c.border = thin_border

    # G: Notes
    c = ws.cell(row=row, column=7, value=notes)
    c.font = notes_font
    c.fill = white_fill
    c.alignment = Alignment(vertical='center')
    c.border = thin_border

    # H+: Gantt bars
    light_color = bar_light.get(sc, "E8E8E8")
    for w in range(22):
        col = 8 + w
        c = ws.cell(row=row, column=col)
        c.border = thin_border
        c.alignment = center_align

        if w == today_week and w != week:
            c.fill = today_fill
        elif w == week:
            c.value = "\u2713"
            c.font = Font(name="Arial", size=10, bold=True, color=WHITE)
            c.fill = PatternFill("solid", fgColor=sc)
        elif w < week:
            c.fill = PatternFill("solid", fgColor=light_color)
        else:
            c.fill = white_fill

    ws.row_dimensions[row].height = 22
    row += 1

# Spacer
row += 1

# Recommendations header
ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=29)
c = ws.cell(row=row, column=1, value="RECOMMENDED IMPROVEMENTS")
c.font = Font(name="Arial", size=12, bold=True, color=GREEN)
c.fill = dark_fill
fill_row(row, dark_fill)
ws.row_dimensions[row].height = 30
row += 1

recs = [
    ("SRE Integration Agents", "Add Datadog, Splunk, PagerDuty webhook agents for cross-platform anomaly correlation and unified observability."),
    ("Change Request Automation", "Auto-create RFC/CRs in ServiceNow when agents recommend infrastructure or application fixes. Full audit trail."),
    ("Predictive Maintenance", "ML-based prediction of batch job failures, pricing condition expirations, and IDoc spikes before they impact business."),
    ("Cross-Platform Orchestration", "A2A protocol enabling SAP agents to coordinate with Oracle and ServiceNow agents for multi-system incidents."),
    ("Self-Healing Capabilities", "Graduate from recommend-fix to auto-fix-with-approval for low-risk, repeatable operations (password resets, job restarts)."),
    ("Agent Performance Analytics", "Real-time dashboards tracking resolution accuracy, MTTR improvement, and ticket deflection rate per agent."),
]

for i, (title, desc) in enumerate(recs):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=3)
    ws.merge_cells(start_row=row, start_column=4, end_row=row, end_column=29)
    c = ws.cell(row=row, column=1, value=f"  {i+1}. {title}")
    c.font = Font(name="Arial", size=10, bold=True, color=DARK)
    c.fill = light_fill
    c.alignment = Alignment(vertical='center')
    c.border = thin_border
    for col in range(2, 4):
        ws.cell(row=row, column=col).fill = light_fill
        ws.cell(row=row, column=col).border = thin_border
    c = ws.cell(row=row, column=4, value=desc)
    c.font = Font(name="Arial", size=9, color=GRAY)
    c.fill = white_fill
    c.alignment = Alignment(vertical='center', wrap_text=True)
    c.border = thin_border
    for col in range(5, 30):
        ws.cell(row=row, column=col).fill = white_fill
        ws.cell(row=row, column=col).border = thin_border
    ws.row_dimensions[row].height = 32
    row += 1

# Legend
row += 1
ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=29)
c = ws.cell(row=row, column=1, value="LEGEND:   \u2713 = Milestone  |  Complete = Green  |  Ready to Deploy = Cyan  |  Build = Blue  |  Design = Orange  |  FS/SOP = Amber  |  Ideation = Gray  |  TODAY = Apr 12")
c.font = Font(name="Arial", size=8, italic=True, color=GRAY)
c.fill = light_fill

# Freeze panes
ws.freeze_panes = 'H7'
ws.page_setup.orientation = 'landscape'

output = r'C:\Users\jatinarora\desktop\roadmap.xlsx'
wb.save(output)
print(f"Saved to {output}")
print(f"Total rows written: {row}")
