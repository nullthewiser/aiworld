#include "aiworld/client.hpp"

#include <nlohmann/json.hpp>
#include <utility>

namespace aiworld {
namespace {

using nlohmann::json;

// Form encoding: everything but letters, digits and - . _ ~ is written as %XX.
std::string encode(const std::string& text) {
    static const char* const hex = "0123456789ABCDEF";
    static const std::string plain = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
    std::string out;
    for (const char raw : text) {
        const auto byte = static_cast<unsigned char>(raw);
        if (plain.find(raw) != std::string::npos) {
            out += raw;
        } else {
            out += '%';
            out += hex[byte >> 4U];
            out += hex[byte & 15U];
        }
    }
    return out;
}

bool safeAddress(const std::string& server) {
    return server.rfind("https://", 0) == 0 || server.rfind("http://127.0.0.1", 0) == 0 ||
           server.rfind("http://localhost", 0) == 0;
}

// The server's own words when it gives them, otherwise the status.
Error refusal(const Response& response) {
    if (response.status == 0) return {0, "the server did not answer"};
    const auto body = json::parse(response.body, nullptr, false);
    if (body.is_object() && body.contains("message") && body["message"].is_string()) {
        return {response.status, body["message"].get<std::string>()};
    }
    return {response.status, "the server refused the request"};
}

std::string text(const json& from, const char* field) {
    const auto found = from.find(field);
    return found != from.end() && found->is_string() ? found->get<std::string>() : std::string();
}

Pet pet(const json& from) {
    return {text(from, "id"), text(from, "name"), text(from, "species"), text(from, "doing")};
}

template <class T>
Result<T> failed(Error error) {
    return {T{}, std::move(error), false};
}

// Reads a JSON object answer with the given reader.
template <class T, class Read>
Result<T> read(const Result<std::string>& answer, Read reader) {
    if (!answer.ok) return failed<T>(answer.error);
    const auto body = json::parse(answer.value, nullptr, false);
    if (!body.is_object()) return failed<T>({200, "the answer could not be read"});
    return {reader(body), {}, true};
}

}  // namespace

Client::Client(Http& http, std::string server) : http_(http), server_(std::move(server)) {}

Result<bool> Client::signIn(const std::string& keyId, const std::string& keySecret) {
    token_.clear();
    if (!safeAddress(server_)) return failed<bool>({0, "the server address must start with https://"});
    const std::string form =
        "grant_type=client_credentials&client_id=" + encode(keyId) + "&client_secret=" + encode(keySecret);
    const Response response =
        http_.post({server_ + "/auth/connect/token", "application/x-www-form-urlencoded", "", form});
    if (response.status != 200) return failed<bool>(refusal(response));
    const auto body = json::parse(response.body, nullptr, false);
    if (body.is_object()) token_ = text(body, "access_token");
    if (token_.empty()) return failed<bool>({200, "the answer held no token"});
    return {true, {}, true};
}

Result<std::string> Client::call(const std::string& name, const std::string& payload) {
    if (token_.empty()) return failed<std::string>({401, "sign in first"});
    const Response response = http_.post({server_ + "/api/rpc/" + name, "application/json", token_, payload});
    if (response.status != 200) return failed<std::string>(refusal(response));
    return {response.body, {}, true};
}

Result<Me> Client::me() {
    return read<Me>(call("me", "{}"), [](const json& body) {
        Me out{text(body, "username"), 0, {}};
        const auto coins = body.find("coins");
        if (coins != body.end() && coins->is_number_integer()) out.coins = coins->get<int>();
        const auto pets = body.find("pets");
        if (pets != body.end() && pets->is_array()) {
            for (const auto& one : *pets) out.pets.push_back(pet(one));
        }
        return out;
    });
}

Result<Pet> Client::care(const std::string& petId, const std::string& action) {
    const json in = {{"petId", petId}, {"action", action}};
    return read<Pet>(call("pet_care", in.dump()), [](const json& body) {
        const auto found = body.find("pet");
        return found != body.end() && found->is_object() ? pet(*found) : Pet{};
    });
}

Result<std::string> Client::talk(const std::string& petId, const std::string& message) {
    // Text from a platform keyboard may not be valid UTF-8; bad bytes are replaced rather than failing.
    const json in = {{"petId", petId}, {"message", message}};
    return read<std::string>(call("pet_talk", in.dump(-1, ' ', false, json::error_handler_t::replace)),
                             [](const json& body) { return text(body, "reply"); });
}

}  // namespace aiworld
