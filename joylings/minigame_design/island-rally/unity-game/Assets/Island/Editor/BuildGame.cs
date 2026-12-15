using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Island.Editor
{
    public static class BuildGame
    {
        public static void Build()
        {
            const string path = "Assets/Island/Play.unity";
            if (!File.Exists(path))
            {
                var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                var camera = new GameObject("Sea").AddComponent<Camera>();
                camera.clearFlags = CameraClearFlags.SolidColor;
                camera.backgroundColor = new Color(.36f, .8f, .9f);
                camera.gameObject.AddComponent<AudioListener>();
                new GameObject("Island Rally").AddComponent<IslandGame>();
                EditorSceneManager.SaveScene(scene, path);
            }
            EditorBuildSettings.scenes = new[]{new EditorBuildSettingsScene(path,true)};
            PlayerSettings.companyName = "AThought";
            PlayerSettings.productName = "Island Rally";
            PlayerSettings.bundleVersion = "1.0.0";
            PlayerSettings.SplashScreen.show = false;
            PlayerSettings.runInBackground = false;
            PlayerSettings.colorSpace = ColorSpace.Gamma;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.resizableWindow = true;
            PlayerSettings.defaultScreenWidth = 1200;
            PlayerSettings.defaultScreenHeight = 760;
            var target = EditorUserBuildSettings.activeBuildTarget;
            bool web = target == BuildTarget.WebGL;
            if (web)
            {
                PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
                PlayerSettings.WebGL.decompressionFallback = true;
                PlayerSettings.WebGL.dataCaching = true;
                PlayerSettings.WebGL.nameFilesAsHashes = true;
                PlayerSettings.WebGL.initialMemorySize = 64;
                PlayerSettings.WebGL.maximumMemorySize = 256;
                PlayerSettings.WebGL.template = "PROJECT:Islands";
                PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Low);
                PlayerSettings.SetIl2CppCompilerConfiguration(NamedBuildTarget.WebGL, Il2CppCompilerConfiguration.Release);
            }
            var output = web ? "../Builds/UnityWeb" : "../Builds/Windows/IslandRally.exe";
            var report = BuildPipeline.BuildPlayer(new[]{path}, Path.GetFullPath(output), target, BuildOptions.None);
            if (report.summary.result != BuildResult.Succeeded) throw new Exception("Build failed: " + report.summary.result);
        }
    }
}
