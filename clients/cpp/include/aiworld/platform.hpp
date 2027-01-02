// What a platform has to provide. Each console or engine implements this with its own SDK; nothing else in the
// client touches the operating system. Code built on a console maker's SDK belongs in a private repository.
#ifndef AIWORLD_PLATFORM_HPP
#define AIWORLD_PLATFORM_HPP
#include <string>

namespace aiworld {

struct Request {
    std::string url;
    std::string contentType;
    std::string bearer;  // empty when there is no token yet
    std::string body;
};

struct Response {
    int status = 0;  // 0 when nothing answered
    std::string body;
};

/// HTTPS as the platform does it. Certificates must be checked.
class Http {
  public:
    Http() = default;
    Http(const Http&) = delete;
    Http& operator=(const Http&) = delete;
    virtual Response post(const Request& request) = 0;

  protected:
    // Whoever made an adapter destroys it; the client only borrows it, so nothing deletes through this type.
    ~Http() = default;
};

}  // namespace aiworld

#endif  // AIWORLD_PLATFORM_HPP
