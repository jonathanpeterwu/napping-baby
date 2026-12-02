#!/usr/bin/env ruby
# frozen_string_literal: true
#
# Idempotently wires the NurtureRhythm iOS widgets + nap Live Activity into
# ios/App/App.xcodeproj:
#   * App target: WidgetBridgePlugin.swift, NurtureBridgeViewController.swift,
#     Shared/NapActivityAttributes.swift, App.entitlements (CODE_SIGN_ENTITLEMENTS)
#   * New app-extension target "NurtureRhythmWidgets" (iOS 16.2, WidgetKit/SwiftUI)
#   * "Embed Foundation Extensions" copy phase + target dependency on the App target
#
# Usage (from repo root):
#   gem install --user-install xcodeproj
#   ruby ios/scripts/add_widget_target.rb
#
# Safe to re-run: existing files/targets/phases are reused, settings re-applied.

require 'xcodeproj'

ROOT = File.expand_path('..', __dir__) # ios/
PROJECT_PATH = File.join(ROOT, 'App', 'App.xcodeproj')

APP_TARGET_NAME = 'App'
EXT_NAME = 'NurtureRhythmWidgets'
EXT_BUNDLE_ID = 'com.nurturerhythm.app.widgets'
EXT_DEPLOYMENT_TARGET = '16.2'
EMBED_PHASE_NAME = 'Embed Foundation Extensions'

project = Xcodeproj::Project.open(PROJECT_PATH)
app_target = project.targets.find { |t| t.name == APP_TARGET_NAME } or abort('App target not found')
main_group = project.main_group

def ensure_group(parent, name, path)
  parent.children.find { |c| c.is_a?(Xcodeproj::Project::Object::PBXGroup) && (c.path == path || c.name == name) } ||
    parent.new_group(name, path)
end

def ensure_file(group, path)
  group.files.find { |f| f.path == path } || group.new_reference(path)
end

def ensure_in_sources(target, file_ref)
  return if target.source_build_phase.files_references.include?(file_ref)

  target.source_build_phase.add_file_reference(file_ref, true)
end

def ensure_framework(project, target, name)
  phase = target.frameworks_build_phase
  return if phase.files.any? { |bf| bf.file_ref && bf.file_ref.path.to_s.end_with?("#{name}.framework") }

  ref = project.frameworks_group.files.find { |f| f.path.to_s.end_with?("#{name}.framework") } ||
        project.frameworks_group.new_reference("System/Library/Frameworks/#{name}.framework", :sdk_root)
  ref.source_tree = 'SDKROOT'
  ref.last_known_file_type = 'wrapper.framework'
  ref.name = "#{name}.framework"
  phase.add_file_reference(ref, true)
end

# ---------------------------------------------------------------------------
# Groups & file references
# ---------------------------------------------------------------------------
app_group = main_group.children.find { |c| c.respond_to?(:path) && c.path == 'App' } or abort('App group not found')
shared_group = ensure_group(main_group, 'Shared', 'Shared')
ext_group = ensure_group(main_group, EXT_NAME, EXT_NAME)

plugin_ref = ensure_file(app_group, 'WidgetBridgePlugin.swift')
bridge_vc_ref = ensure_file(app_group, 'NurtureBridgeViewController.swift')
ensure_file(app_group, 'App.entitlements')
attributes_ref = ensure_file(shared_group, 'NapActivityAttributes.swift')

ext_swift_refs = %w[NurtureRhythmWidgetsBundle.swift NurtureRhythmWidget.swift NapLiveActivityWidget.swift].map do |f|
  ensure_file(ext_group, f)
end
ensure_file(ext_group, 'Info.plist')
ensure_file(ext_group, "#{EXT_NAME}.entitlements")

# ---------------------------------------------------------------------------
# App target
# ---------------------------------------------------------------------------
[plugin_ref, bridge_vc_ref, attributes_ref].each { |ref| ensure_in_sources(app_target, ref) }
ensure_framework(project, app_target, 'WidgetKit')

app_target.build_configurations.each do |config|
  config.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
  config.build_settings['SWIFT_VERSION'] ||= '5.0'
end

# ---------------------------------------------------------------------------
# Widget extension target
# ---------------------------------------------------------------------------
ext_target = project.targets.find { |t| t.name == EXT_NAME }
unless ext_target
  ext_target = project.new_target(:app_extension, EXT_NAME, :ios, EXT_DEPLOYMENT_TARGET, project.products_group, :swift)
  # new_target links Foundation by default; harmless but keep the phase tidy.
  ext_target.frameworks_build_phase.files.dup.each do |bf|
    ref = bf.file_ref
    next unless ref && ref.path.to_s.end_with?('Foundation.framework')

    bf.remove_from_project
    parent = ref.parent
    ref.remove_from_project
    parent.remove_from_project if parent.is_a?(Xcodeproj::Project::Object::PBXGroup) && parent.children.empty? && parent != project.frameworks_group
  end
end

(ext_swift_refs + [attributes_ref]).each { |ref| ensure_in_sources(ext_target, ref) }
ensure_framework(project, ext_target, 'WidgetKit')
ensure_framework(project, ext_target, 'SwiftUI')

app_debug = app_target.build_configurations.find { |c| c.name == 'Debug' }
marketing_version = app_debug&.build_settings&.fetch('MARKETING_VERSION', '1.0') || '1.0'
project_version = app_debug&.build_settings&.fetch('CURRENT_PROJECT_VERSION', '1') || '1'

ext_target.build_configurations.each do |config|
  s = config.build_settings
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['PRODUCT_BUNDLE_IDENTIFIER'] = EXT_BUNDLE_ID
  s['INFOPLIST_FILE'] = "#{EXT_NAME}/Info.plist"
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CODE_SIGN_ENTITLEMENTS'] = "#{EXT_NAME}/#{EXT_NAME}.entitlements"
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = EXT_DEPLOYMENT_TARGET
  s['SDKROOT'] = 'iphoneos'
  s['SKIP_INSTALL'] = 'YES'
  s['SWIFT_VERSION'] = '5.0'
  s['SWIFT_EMIT_LOC_STRINGS'] = 'YES'
  s['MARKETING_VERSION'] = marketing_version
  s['CURRENT_PROJECT_VERSION'] = project_version
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  s['ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME'] = ''
  s['ASSETCATALOG_COMPILER_WIDGET_BACKGROUND_COLOR_NAME'] = ''
  s['SWIFT_ACTIVE_COMPILATION_CONDITIONS'] = config.name == 'Debug' ? 'DEBUG' : ''
  s.delete('CLANG_ENABLE_OBJC_WEAK') # not needed
end

# Target attributes (Xcode UI niceties)
attrs = project.root_object.attributes['TargetAttributes'] ||= {}
attrs[ext_target.uuid] ||= {}
attrs[ext_target.uuid]['CreatedOnToolsVersion'] ||= '16.0'
attrs[ext_target.uuid]['ProvisioningStyle'] = 'Automatic'

# ---------------------------------------------------------------------------
# Embed extension in App + dependency
# ---------------------------------------------------------------------------
app_target.add_dependency(ext_target) unless app_target.dependencies.any? { |d| d.target == ext_target }

embed_phase = app_target.copy_files_build_phases.find { |p| p.name == EMBED_PHASE_NAME }
unless embed_phase
  embed_phase = app_target.new_copy_files_build_phase(EMBED_PHASE_NAME)
  embed_phase.symbol_dst_subfolder_spec = :plug_ins
  embed_phase.dst_path = ''
end
product_ref = ext_target.product_reference
unless embed_phase.files_references.include?(product_ref)
  bf = embed_phase.add_file_reference(product_ref, true)
  bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
end

project.save
puts "✔ #{EXT_NAME} wired into #{PROJECT_PATH}"
