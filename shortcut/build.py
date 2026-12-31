#!/usr/bin/env python3
"""Writes the Health shortcut (unsigned). Signing: see server/README.md.

Apple does not document the format. The shapes come from a shortcut exported by a real iPhone (Watch2Whoop, MIT):
every sample goes into one variable, one Text action prints it as columns, so a type without data does not stop the run.
Food and steps are grouped by day: Health then gives its own daily totals, and iOS asks before a shortcut sends many samples.
    python3 shortcut/build.py out.shortcut
"""
import plistlib, sys, uuid

DAYS = '7'
# only what the scale, Cronometer and the phone write: iOS shows a "No Samples Found" alert on every run for a type without data
# stored names, not the labels the app shows: "Dietary Energy" is stored as "Dietary Calories" and finds nothing under its label
TYPES = [('Weight', False), ('Body Fat Percentage', False), ('Steps', True), ('Dietary Calories', True), ('Protein', True), ('Carbohydrates', True), ('Total Fat', True)]
uid = lambda: str(uuid.uuid5(uuid.NAMESPACE_URL, f'health-{len(actions)}')).upper()
actions = []

def add(name, **params):
    actions.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.' + name, 'WFWorkflowActionParameters': params})
    return params.get('UUID')

def output(u, name): return {'Value': {'OutputUUID': u, 'OutputName': name, 'Type': 'ActionOutput'}, 'WFSerializationType': 'WFTextTokenAttachment'}

for label, daily in TYPES:
    u = add('filter.health.quantity', UUID=uid(), WFContentItemLimitEnabled=False, WFHKSampleFilteringFillMissing=False,
            **({'WFHKSampleFilteringGroupBy': 'Day'} if daily else {}),
            WFContentItemFilter={'WFSerializationType': 'WFContentPredicateTableTemplate', 'Value': {
                'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False, 'WFActionParameterFilterTemplates': [
                    {'Bounded': True, 'Operator': 4, 'Property': 'Type', 'Removable': False,
                     'Values': {'Enumeration': {'Value': label, 'WFSerializationType': 'WFStringSubstitutableState'}}},
                    {'Bounded': True, 'Operator': 1001, 'Property': 'Start Date', 'Removable': False, 'Values': {'Number': DAYS, 'Unit': 16}}]}})
    add('appendvariable', WFVariableName='Samples', WFInput=output(u, 'Health Samples'))

prop = lambda name, *more: {'Type': 'Variable', 'VariableName': 'Samples', 'Aggrandizements': [{'Type': 'WFPropertyVariableAggrandizement', 'PropertyName': name}, *more]}
iso = {'Type': 'WFDateFormatVariableAggrandizement', 'WFDateFormatStyle': 'ISO 8601', 'WFISO8601IncludeTime': True}
text, slots = '', {}
for head, var in (('@@type', prop('Type')), ('@@start', prop('Start Date', iso)), ('@@value', {'Type': 'Variable', 'VariableName': 'Samples'}), ('@@unit', prop('Unit'))):
    text += head + '\n'; slots[f'{{{len(text)}, 1}}'] = var; text += '\ufffc\n'
t = add('gettext', UUID=uid(), WFTextActionText={'Value': {'string': text, 'attachmentsByRange': slots}, 'WFSerializationType': 'WFTextTokenString'})
c = add('text.combine', UUID=uid(), text=output(t, 'Text'))
add('downloadurl', UUID=uid(), WFURL='https://', WFHTTPMethod='POST', WFHTTPBodyType='File', WFRequestVariable=output(c, 'Combined Text'))

# iOS 27 keeps automations inside the shortcut and shows their switch while it is being added; older versions ignore both keys.
# The question must have no default answer: with one, the switch looks on and the automation arrives off.
# Closing Cronometer is the moment its food is in Health and the phone is unlocked (Health cannot be read on a locked one).
TRIGGER = str(uuid.uuid5(uuid.NAMESPACE_URL, 'garou-cronometer-closed')).upper()
flow = {
    'WFWorkflowTriggers': [{'WFTriggerIdentifier': 'WFAppInFocusTrigger', 'WFTriggerUUID': TRIGGER, 'WFTriggerSerializedParameters': {
        'WFAppState': 'closed', 'WFSelectedApps': {'BundleIdentifier': 'CRONOMETER-GOLD', 'Name': 'Cronometer', 'TeamIdentifier': 'YLE5EK4V88'}}}],
    'WFWorkflowActions': actions, 'WFWorkflowClientVersion': '4610', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900',
    'WFWorkflowIcon': {'WFWorkflowIconStartColor': 255, 'WFWorkflowIconGlyphNumber': 61440}, 'WFWorkflowHasOutputFallback': False,
    'WFWorkflowTypes': [], 'WFWorkflowInputContentItemClasses': ['WFStringContentItem'], 'WFWorkflowOutputContentItemClasses': [],
    'WFWorkflowImportQuestions': [{'Category': 'Parameter', 'ParameterKey': 'WFURL', 'ActionIndex': len(actions) - 1, 'DefaultValue': '', 'Text': 'Хуулсан кодоо энд тавь (Paste)'},
        {'Category': 'Trigger', 'ParameterKey': '__enabled__', 'TriggerUUID': TRIGGER, 'Text': 'Үүнийг асаа: Cronometer хаах бүрт дата өөрөө орно'}],
}
with open(sys.argv[1], 'wb') as f: plistlib.dump(flow, f, fmt=plistlib.FMT_BINARY)
