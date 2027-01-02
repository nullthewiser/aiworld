// Unity 2022.3 or later: add to a GameObject, set the three values, and listen to Shown and Said.
using System;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

public sealed class CreatureBridge : MonoBehaviour
{
    public string bridgeUrl = "http://127.0.0.1:8095";
    public string world = "unity";
    public string token = "";

    public event Action<string, string, string> Shown; // character id, name, place
    public event Action<string, string> Said;          // character id, text

    [Serializable] private class Command { public string type; public string characterId; public string name; public string near; public string text; }
    [Serializable] private class Reply { public Command[] commands; }

    // One request at a time: the next poll waits for this one.
    private IEnumerator Start()
    {
        var wait = new WaitForSeconds(2);
        while (true)
        {
            using (var request = UnityWebRequest.Get($"{bridgeUrl}/v1/worlds/{world}/commands"))
            {
                Sign(request, "");
                request.timeout = 10;
                yield return request.SendWebRequest();
                if (request.result == UnityWebRequest.Result.Success && request.responseCode == 200) Handle(request.downloadHandler.text);
            }
            yield return wait;
        }
    }

    // Standard Webhooks headers: the secret signs each request and never travels.
    private void Sign(UnityWebRequest request, string body)
    {
        var id = Guid.NewGuid().ToString("N");
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);
        using var mac = new HMACSHA256(Encoding.UTF8.GetBytes(token));
        var digest = mac.ComputeHash(Encoding.UTF8.GetBytes($"{id}.{now}.{body}"));
        request.SetRequestHeader("webhook-id", id);
        request.SetRequestHeader("webhook-timestamp", now);
        request.SetRequestHeader("webhook-signature", "v1," + Convert.ToBase64String(digest));
    }

    private void Handle(string body)
    {
        Reply reply;
        try { reply = JsonUtility.FromJson<Reply>(body); }
        catch (ArgumentException) { return; }
        foreach (var command in reply?.commands ?? Array.Empty<Command>())
        {
            if (command.type == "show") Shown?.Invoke(command.characterId, command.name, command.near);
            else if (command.type == "say") Said?.Invoke(command.characterId, command.text);
        }
    }
}
